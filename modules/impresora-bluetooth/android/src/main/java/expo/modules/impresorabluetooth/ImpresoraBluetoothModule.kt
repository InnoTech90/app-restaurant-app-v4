package expo.modules.impresorabluetooth

import android.annotation.SuppressLint
import android.app.Activity
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothClass
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothSocket
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import androidx.core.content.ContextCompat
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.IOException
import java.util.UUID
import java.util.concurrent.Executors

/**
 * Impresoras térmicas por Bluetooth clásico (perfil SPP).
 *
 * Cada impresión abre su conexión, manda los bytes y la CIERRA: así la misma
 * impresora la pueden usar varias tablets. Las impresiones se hacen de una en
 * una (cola de un solo hilo), nunca dos a la vez.
 *
 * Los permisos los pide JavaScript antes de llamar (utils/impresion/impresora.js).
 */
@SuppressLint("MissingPermission")
class ImpresoraBluetoothModule : Module() {
  private val cola = Executors.newSingleThreadExecutor()
  private val principal = Handler(Looper.getMainLooper())
  private var activacionPendiente: Promise? = null
  private var cancelarBusqueda: (() -> Unit)? = null

  private val contexto: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val adaptador: BluetoothAdapter?
    get() = (contexto.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager)?.adapter

  override fun definition() = ModuleDefinition {
    Name("ImpresoraBluetooth")

    // Enciende el Bluetooth (Android le pregunta al usuario). Regresa si quedó encendido.
    AsyncFunction("encender") { promise: Promise ->
      val bt = adaptador
      val actividad = appContext.currentActivity
      when {
        bt == null -> promise.reject("SIN_BLUETOOTH", "El dispositivo no tiene Bluetooth", null)
        bt.isEnabled -> promise.resolve(true)
        actividad == null -> promise.resolve(false)
        else -> {
          activacionPendiente?.resolve(false)
          activacionPendiente = promise
          try {
            actividad.startActivityForResult(
              Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE),
              CODIGO_ENCENDER
            )
          } catch (e: Exception) {
            activacionPendiente = null
            promise.resolve(false)
          }
        }
      }
    }

    OnActivityResult { _, resultado ->
      if (resultado.requestCode == CODIGO_ENCENDER) {
        activacionPendiente?.resolve(resultado.resultCode == Activity.RESULT_OK)
        activacionPendiente = null
      }
    }

    // Dispositivos ya emparejados en Ajustes de Android.
    AsyncFunction("emparejadas") {
      adaptador?.bondedDevices.orEmpty().map { describir(it) }
    }

    // Busca dispositivos cercanos que aún no están emparejados (unos 12 segundos).
    AsyncFunction("buscar") { promise: Promise -> buscar(promise) }

    // Conecta, manda los bytes (en base64) y cierra la conexión.
    AsyncFunction("imprimir") { mac: String, datos: String, promise: Promise ->
      cola.execute { imprimir(mac, datos, promise) }
    }

    OnDestroy {
      cancelarBusqueda?.invoke()
      cola.shutdown()
    }
  }

  private fun describir(dispositivo: BluetoothDevice) = mapOf(
    "name" to dispositivo.name,
    "address" to dispositivo.address,
    "esImpresora" to
      (dispositivo.bluetoothClass?.majorDeviceClass == BluetoothClass.Device.Major.IMAGING)
  )

  private fun buscar(promise: Promise) {
    val bt = adaptador
    if (bt == null || !bt.isEnabled) {
      promise.reject("BLUETOOTH_APAGADO", "El Bluetooth está apagado", null)
      return
    }
    cancelarBusqueda?.invoke()

    val ctx = contexto
    val encontrados = LinkedHashMap<String, Map<String, Any?>>()
    var terminada = false
    lateinit var receptor: BroadcastReceiver

    fun terminar() {
      if (terminada) return
      terminada = true
      cancelarBusqueda = null
      runCatching { ctx.unregisterReceiver(receptor) }
      runCatching { bt.cancelDiscovery() }
      promise.resolve(encontrados.values.toList())
    }

    receptor = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
          BluetoothDevice.ACTION_FOUND -> {
            @Suppress("DEPRECATION")
            val d: BluetoothDevice? = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
            if (d != null && d.bondState != BluetoothDevice.BOND_BONDED) {
              encontrados[d.address] = describir(d)
            }
          }
          BluetoothAdapter.ACTION_DISCOVERY_FINISHED -> terminar()
        }
      }
    }

    bt.cancelDiscovery()
    // Se espera un momento para no confundir el fin de una búsqueda anterior con esta.
    principal.postDelayed({
      if (terminada) return@postDelayed
      val filtro = IntentFilter(BluetoothDevice.ACTION_FOUND)
      filtro.addAction(BluetoothAdapter.ACTION_DISCOVERY_FINISHED)
      ContextCompat.registerReceiver(ctx, receptor, filtro, ContextCompat.RECEIVER_EXPORTED)
      val iniciada = runCatching { bt.startDiscovery() }.getOrDefault(false)
      if (!iniciada) terminar()
    }, 300)
    principal.postDelayed({ terminar() }, MAXIMO_BUSQUEDA_MS)
    cancelarBusqueda = { terminar() }
  }

  private fun imprimir(mac: String, datos: String, promise: Promise) {
    var socket: BluetoothSocket? = null
    try {
      val bt = adaptador
      if (bt == null || !bt.isEnabled) {
        promise.reject("BLUETOOTH_APAGADO", "El Bluetooth está apagado", null)
        return
      }
      if (!BluetoothAdapter.checkBluetoothAddress(mac)) {
        promise.reject("MAC_INVALIDA", "Dirección de impresora inválida: $mac", null)
        return
      }
      val bytes = Base64.decode(datos, Base64.DEFAULT)

      // Buscar dispositivos mientras se conecta hace fallar la conexión.
      runCatching { bt.cancelDiscovery() }
      socket = conectar(bt.getRemoteDevice(mac))

      val salida = socket.outputStream
      for (inicio in bytes.indices step TAMANO_BLOQUE) {
        salida.write(bytes, inicio, minOf(TAMANO_BLOQUE, bytes.size - inicio))
        salida.flush()
        Thread.sleep(20)
      }
      // Cerrar de inmediato corta el final del ticket: se da tiempo a que llegue.
      Thread.sleep(minOf(700L + bytes.size / 4, 4000L))
      promise.resolve(true)
    } catch (e: SecurityException) {
      promise.reject("SIN_PERMISO", "Falta el permiso de Bluetooth", e)
    } catch (e: SinConexion) {
      promise.reject("SIN_CONEXION", e.message, e)
    } catch (e: Exception) {
      Log.w(TAG, "Falló el envío a $mac", e)
      promise.reject("ENVIO_INTERRUMPIDO", e.message ?: "Se cortó la conexión", e)
    } finally {
      runCatching { socket?.close() }
    }
  }

  /**
   * No todas las impresoras aceptan el mismo tipo de conexión, por eso se
   * prueban tres. Si todas fallan rápido (p. ej. la está usando otra tablet)
   * se da una segunda vuelta.
   */
  private fun conectar(dispositivo: BluetoothDevice): BluetoothSocket {
    val formas = listOf<Pair<String, () -> BluetoothSocket>>(
      "segura" to { dispositivo.createRfcommSocketToServiceRecord(SPP) },
      "insegura" to { dispositivo.createInsecureRfcommSocketToServiceRecord(SPP) },
      "canal 1" to {
        dispositivo.javaClass
          .getMethod("createRfcommSocket", Int::class.javaPrimitiveType)
          .invoke(dispositivo, 1) as BluetoothSocket
      }
    )
    val inicio = SystemClock.elapsedRealtime()
    var ultimoError: Exception? = null
    repeat(2) {
      for ((nombre, crear) in formas) {
        if (SystemClock.elapsedRealtime() - inicio > MAXIMO_CONEXION_MS) return@repeat
        var socket: BluetoothSocket? = null
        try {
          socket = crear()
          socket.connect()
          Log.i(TAG, "Conectada a ${dispositivo.address} (conexión $nombre)")
          return socket
        } catch (e: SecurityException) {
          runCatching { socket?.close() }
          throw e
        } catch (e: Exception) {
          Log.w(TAG, "Conexión $nombre falló con ${dispositivo.address}: ${e.message}")
          ultimoError = e
          runCatching { socket?.close() }
          Thread.sleep(400)
        }
      }
      Thread.sleep(800)
    }
    throw SinConexion("La impresora no respondió", ultimoError)
  }

  private class SinConexion(mensaje: String, causa: Throwable?) : IOException(mensaje, causa)

  private companion object {
    const val TAG = "ImpresoraBluetooth"
    const val CODIGO_ENCENDER = 48213
    const val TAMANO_BLOQUE = 512
    const val MAXIMO_BUSQUEDA_MS = 15_000L
    const val MAXIMO_CONEXION_MS = 12_000L
    val SPP: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
  }
}
