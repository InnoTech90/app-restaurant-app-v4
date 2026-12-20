package expo.modules.impresorabluetooth

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.util.Base64
import java.io.ByteArrayOutputStream
import org.json.JSONObject

/**
 * Pinta el ticket en blanco y negro. Recibe la salida de dibujarTicket()
 * (src/utils/impresion/ticketCuenta.js): textos, trazos y logo ya con su
 * posición, en puntos de impresora. Aquí no se decide nada del diseño.
 */
internal object DibujoTicket {
  /** `datos`: 1 bit por punto (1 = negro), filas de ancho/8 bytes. */
  class Resultado(val datos: ByteArray, val vista: Bitmap?)

  private const val ALTO_TRAMO = 800 // se pinta por tramos para no gastar memoria
  private const val UMBRAL = 150 // más oscuro que esto se imprime

  fun pintar(json: String, conVista: Boolean): Resultado {
    val ticket = JSONObject(json)
    val ancho = ticket.getInt("ancho")
    val alto = ticket.getInt("alto")
    val bytesPorFila = (ancho + 7) / 8
    val datos = ByteArray(bytesPorFila * alto)
    val vista = if (conVista) Bitmap.createBitmap(ancho, alto, Bitmap.Config.ARGB_8888) else null
    val logo = ticket.optJSONObject("logo")?.let { leerLogo(it) }

    val tramo = Bitmap.createBitmap(ancho, minOf(ALTO_TRAMO, alto), Bitmap.Config.ARGB_8888)
    val pixeles = IntArray(ancho * tramo.height)
    var inicio = 0
    while (inicio < alto) {
      val filas = minOf(tramo.height, alto - inicio)
      val lienzo = Canvas(tramo)
      lienzo.drawColor(Color.WHITE)
      lienzo.translate(0f, -inicio.toFloat())
      pintarTodo(lienzo, ticket, logo, inicio, inicio + filas)

      tramo.getPixels(pixeles, 0, ancho, 0, 0, ancho, filas)
      for (i in 0 until ancho * filas) {
        val negro = Color.green(pixeles[i]) < UMBRAL // todo es gris: basta un color
        pixeles[i] = if (negro) Color.BLACK else Color.WHITE
        if (negro) {
          val x = i % ancho
          val b = (inicio + i / ancho) * bytesPorFila + x / 8
          datos[b] = (datos[b].toInt() or (0x80 shr (x % 8))).toByte()
        }
      }
      vista?.setPixels(pixeles, 0, ancho, 0, inicio, ancho, filas)
      inicio += filas
    }
    return Resultado(datos, vista)
  }

  fun aPng(imagen: Bitmap): String {
    val salida = ByteArrayOutputStream()
    imagen.compress(Bitmap.CompressFormat.PNG, 100, salida)
    return "data:image/png;base64," + Base64.encodeToString(salida.toByteArray(), Base64.NO_WRAP)
  }

  private class Logo(val imagen: Bitmap, val x: Float, val y: Float)

  private fun leerLogo(json: JSONObject): Logo? {
    val png = Base64.decode(json.getString("vista").substringAfter(","), Base64.DEFAULT)
    val imagen = BitmapFactory.decodeByteArray(png, 0, png.size) ?: return null
    return Logo(imagen, json.getDouble("x").toFloat(), json.getDouble("y").toFloat())
  }

  private fun pintarTodo(lienzo: Canvas, ticket: JSONObject, logo: Logo?, desde: Int, hasta: Int) {
    // Sin filtro: el logo ya viene en puntos exactos
    logo?.let { lienzo.drawBitmap(it.imagen, it.x, it.y, null) }

    val negro = Paint().apply { color = Color.BLACK }
    val trazos = ticket.getJSONArray("trazos")
    for (i in 0 until trazos.length()) {
      val t = trazos.getJSONArray(i)
      val x = t.getDouble(0).toFloat()
      val y = t.getDouble(1).toFloat()
      lienzo.drawRect(x, y, x + t.getDouble(2).toFloat(), y + t.getDouble(3).toFloat(), negro)
    }

    val proporciones = ticket.getJSONObject("proporciones")
    val letra = Paint().apply {
      color = Color.BLACK
      isAntiAlias = true
      isSubpixelText = true
      style = Paint.Style.FILL_AND_STROKE
      typeface = if (ticket.optString("letra") == "clasica") {
        Typeface.create("serif-monospace", Typeface.NORMAL)
      } else {
        Typeface.MONOSPACE
      }
    }
    val textos = ticket.getJSONArray("textos")
    for (i in 0 until textos.length()) {
      val t = textos.getJSONObject(i)
      val anchoLetra = t.getDouble("anchoLetra").toFloat()
      val y = t.getDouble("y").toFloat()
      if (y > hasta || y + anchoLetra * 2.5f < desde) continue

      letra.textSize = anchoLetra * proporciones.getDouble("tamano").toFloat()
      val grosor = if (t.getBoolean("negrita")) "trazoNegrita" else "trazoNormal"
      letra.strokeWidth = anchoLetra * proporciones.getDouble(grosor).toFloat()
      val base = y + anchoLetra * proporciones.getDouble("base").toFloat()
      val x = t.getDouble("x").toFloat()
      // Letra por letra, cada una centrada en su columna: nunca se descuadran los montos
      t.getString("texto").forEachIndexed { n, c ->
        val s = c.toString()
        lienzo.drawText(s, x + n * anchoLetra + (anchoLetra - letra.measureText(s)) / 2, base, letra)
      }
    }
  }
}
