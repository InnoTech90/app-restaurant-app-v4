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
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.net.Uri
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
import java.io.ByteArrayOutputStream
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

    // Impresoras ya emparejadas en Ajustes de Android.
    AsyncFunction("emparejadas") {
      adaptador?.bondedDevices.orEmpty().filter { esImpresora(it) }.map { describir(it) }
    }

    // Empareja (Android pide el PIN). Regresa si quedó emparejada.
    AsyncFunction("emparejar") { mac: String, promise: Promise ->
      cola.execute {
        responder(promise) {
          val dispositivo = adaptador!!.getRemoteDevice(mac)
          adaptador?.cancelDiscovery()
          dispositivo.bondState == BluetoothDevice.BOND_BONDED ||
            (dispositivo.createBond() && esperarEmparejado(dispositivo))
        }
      }
    }

    // Quita el emparejamiento de Android. Regresa false si el sistema no lo permitió.
    AsyncFunction("olvidar") { mac: String, promise: Promise ->
      cola.execute {
        responder(promise) {
          val dispositivo = adaptador!!.getRemoteDevice(mac)
          // Android no ofrece una función pública para esto
          dispositivo.javaClass.getMethod("removeBond").invoke(dispositivo)
          esperar(5_000) { dispositivo.bondState == BluetoothDevice.BOND_NONE }
        }
      }
    }

    // Busca impresoras cercanas que aún no están emparejadas (unos 12 segundos).
    AsyncFunction("buscar") { promise: Promise -> buscar(promise) }

    // Convierte el logo a puntos blancos y negros. null si no se puede leer.
    AsyncFunction("imagen") { ruta: String, anchoMaximo: Int, altoMaximo: Int ->
      convertirImagen(ruta, anchoMaximo, altoMaximo)
    }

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
    "address" to dispositivo.address
  )

  /**
   * Una impresora se reconoce por su nombre (PT-210 y similares) o por el tipo
   * que anuncia. Muchas térmicas baratas no anuncian ninguno, por eso el nombre
   * también cuenta; pero si dice ser teléfono, bocina, etc., nunca aparece.
   */
  private fun esImpresora(dispositivo: BluetoothDevice): Boolean {
    // Solo Bluetooth de baja energía: no acepta la conexión que usa la impresión
    if (dispositivo.type == BluetoothDevice.DEVICE_TYPE_LE) return false
    val nombre = dispositivo.name.orEmpty()
    if (PT210.containsMatchIn(nombre)) return true

    val clase = dispositivo.bluetoothClass
    return when (clase?.majorDeviceClass) {
      BluetoothClass.Device.Major.IMAGING -> {
        val subtipo = (clase?.deviceClass ?: 0) and 0xF0 // 0x80 impresora; 0x10-0x40 pantalla, cámara, escáner
        subtipo == 0 || subtipo and 0x80 != 0
      }
      null, BluetoothClass.Device.Major.MISC, BluetoothClass.Device.Major.UNCATEGORIZED ->
        NOMBRE_IMPRESORA.containsMatchIn(nombre)
      else -> false
    }
  }

  private fun esperar(maximoMs: Long, listo: () -> Boolean): Boolean {
    val fin = SystemClock.elapsedRealtime() + maximoMs
    while (SystemClock.elapsedRealtime() < fin) {
      if (listo()) return true
      Thread.sleep(150)
    }
    return listo()
  }

  /** Espera a que el usuario acepte o escriba el PIN; termina antes si cancela. */
  private fun esperarEmparejado(dispositivo: BluetoothDevice): Boolean {
    esperar(3_000) { dispositivo.bondState != BluetoothDevice.BOND_NONE }
    esperar(40_000) { dispositivo.bondState != BluetoothDevice.BOND_BONDING }
    return dispositivo.bondState == BluetoothDevice.BOND_BONDED
  }

  private fun responder(promise: Promise, accion: () -> Boolean) {
    try {
      promise.resolve(accion())
    } catch (e: SecurityException) {
      promise.reject("SIN_PERMISO", "Falta el permiso de Bluetooth", e)
    } catch (e: Exception) {
      Log.w(TAG, "Emparejar/olvidar falló", e)
      promise.resolve(false)
    }
  }

  private fun buscar(promise: Promise) {
    val bt = adaptador
    if (bt == null || !bt.isEnabled) {
      promise.reject("BLUETOOTH_APAGADO", "El Bluetooth está apagado", null)
      return
    }
    cancelarBusqueda?.invoke()

    val ctx = contexto
    val encontrados = LinkedHashMap<String, BluetoothDevice>()
    var terminada = false
    lateinit var receptor: BroadcastReceiver

    fun terminar() {
      if (terminada) return
      terminada = true
      cancelarBusqueda = null
      runCatching { ctx.unregisterReceiver(receptor) }
      runCatching { bt.cancelDiscovery() }
      // Se filtra al final: el nombre de algunos llega después de encontrarlos
      promise.resolve(
        encontrados.values
          .filter { it.bondState != BluetoothDevice.BOND_BONDED && esImpresora(it) }
          .map { describir(it) }
      )
    }

    receptor = object : BroadcastReceiver() {
      override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
          BluetoothDevice.ACTION_FOUND -> {
            @Suppress("DEPRECATION")
            val d: BluetoothDevice? = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE)
            if (d != null) encontrados[d.address] = d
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

  /**
   * Las térmicas solo imprimen negro o nada. Los tonos se simulan con puntos
   * (difusión de error Floyd-Steinberg), recortando antes el margen vacío.
   */
  private fun convertirImagen(ruta: String, anchoMaximo: Int, altoMaximo: Int): Map<String, Any>? {
    val archivo = Uri.parse(ruta).path ?: return null
    val medidas = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(archivo, medidas)
    if (medidas.outWidth <= 0 || medidas.outHeight <= 0) return null
    val lectura = BitmapFactory.Options().apply {
      while (maxOf(medidas.outWidth, medidas.outHeight) / inSampleSize.coerceAtLeast(1) > 1600) {
        inSampleSize = inSampleSize.coerceAtLeast(1) * 2
      }
    }
    val original = BitmapFactory.decodeFile(archivo, lectura) ?: return null

    // Un logo claro sobre fondo transparente no se vería en papel blanco: se invierte.
    val w = original.width
    val h = original.height
    val pixeles = IntArray(w * h)
    original.getPixels(pixeles, 0, w, 0, 0, w, h)
    var visibles = 0
    var sumaLuz = 0.0
    for (p in pixeles) {
      if (Color.alpha(p) > 128) {
        visibles++
        sumaLuz += luz(p)
      }
    }
    if (visibles == 0) return null
    val invertir = visibles < pixeles.size * 0.95 && sumaLuz / visibles > 200

    // Gris sobre papel blanco, y límites de lo que sí tiene tinta
    var izq = w
    var der = -1
    var arriba = h
    var abajo = -1
    for (i in pixeles.indices) {
      val alfa = Color.alpha(pixeles[i]) / 255.0
      val tono = if (invertir) 255 - luz(pixeles[i]) else luz(pixeles[i])
      val gris = (tono * alfa + 255 * (1 - alfa)).toInt().coerceIn(0, 255)
      pixeles[i] = Color.rgb(gris, gris, gris)
      if (gris < 240) {
        val x = i % w
        val y = i / w
        if (x < izq) izq = x
        if (x > der) der = x
        if (y < arriba) arriba = y
        if (y > abajo) abajo = y
      }
    }
    if (der < 0) return null

    val recorte = Bitmap.createBitmap(
      Bitmap.createBitmap(pixeles, w, h, Bitmap.Config.ARGB_8888),
      izq, arriba, der - izq + 1, abajo - arriba + 1
    )
    val escala = minOf(anchoMaximo.toDouble() / recorte.width, altoMaximo.toDouble() / recorte.height)
    val ancho = (recorte.width * escala).toInt().coerceAtLeast(1)
    val alto = (recorte.height * escala).toInt().coerceAtLeast(1)
    // Reducir a la mitad varias veces conserva las líneas delgadas
    var reducido = recorte
    while (reducido.width / 2 >= ancho && reducido.height / 2 >= alto) {
      reducido = Bitmap.createScaledBitmap(reducido, reducido.width / 2, reducido.height / 2, true)
    }
    reducido = Bitmap.createScaledBitmap(reducido, ancho, alto, true)

    val grises = FloatArray(ancho * alto)
    for (y in 0 until alto) for (x in 0 until ancho) {
      grises[y * ancho + x] = Color.red(reducido.getPixel(x, y)).toFloat()
    }
    val bytesPorFila = (ancho + 7) / 8
    val datos = ByteArray(bytesPorFila * alto)
    val vista = Bitmap.createBitmap(ancho, alto, Bitmap.Config.ARGB_8888)
    for (y in 0 until alto) for (x in 0 until ancho) {
      val i = y * ancho + x
      val negro = grises[i] < 128
      if (negro) {
        val b = y * bytesPorFila + x / 8
        datos[b] = (datos[b].toInt() or (0x80 shr (x % 8))).toByte()
      }
      vista.setPixel(x, y, if (negro) Color.BLACK else Color.TRANSPARENT)
      val error = grises[i] - if (negro) 0f else 255f
      if (x + 1 < ancho) grises[i + 1] += error * 7 / 16
      if (y + 1 < alto) {
        if (x > 0) grises[i + ancho - 1] += error * 3 / 16
        grises[i + ancho] += error * 5 / 16
        if (x + 1 < ancho) grises[i + ancho + 1] += error * 1 / 16
      }
    }
    val png = ByteArrayOutputStream()
    vista.compress(Bitmap.CompressFormat.PNG, 100, png)
    return mapOf(
      "ancho" to ancho,
      "alto" to alto,
      "datos" to Base64.encodeToString(datos, Base64.NO_WRAP),
      "vista" to "data:image/png;base64," + Base64.encodeToString(png.toByteArray(), Base64.NO_WRAP)
    )
  }

  private fun luz(p: Int) = 0.299 * Color.red(p) + 0.587 * Color.green(p) + 0.114 * Color.blue(p)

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
    val PT210 = Regex("PT-?_? ?210", RegexOption.IGNORE_CASE)
    val NOMBRE_IMPRESORA = Regex(
      "print|impresora|thermal|^(PT|MPT|MTP|RPP|POS|ZJ|XP)[-_ ]?[0-9I]",
      RegexOption.IGNORE_CASE
    )
    val SPP: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
  }
}
