package app.autobook

import android.content.Context
import android.content.Intent
import android.net.Uri
import org.json.JSONObject
import java.net.InetAddress
import java.net.ServerSocket
import java.net.SocketTimeoutException
import kotlin.concurrent.thread

/**
 * chrome.identity.launchWebAuthFlow on a phone. Google does not allow its
 * sign-in inside an app's WebView, so the Fitbit (Google Health) sign-in opens
 * in the phone's browser and comes back to a tiny server on 127.0.0.1 that
 * lives only for that sign-in. The Google Cloud OAuth client needs this
 * redirect URI added once: http://127.0.0.1:53682/
 */
object OAuthLoopback {
    const val PORT = 53682
    const val REDIRECT = "http://127.0.0.1:$PORT/"
    @Volatile private var server: ServerSocket? = null

    fun start(ctx: Context, authUrl: String, done: (JSONObject) -> Unit) {
        runCatching { server?.close() }
        thread(name = "oauth-loopback") {
            val result = JSONObject()
            try {
                ServerSocket(PORT, 1, InetAddress.getByName("127.0.0.1")).use { ss ->
                    server = ss
                    ss.soTimeout = 5 * 60_000
                    val open = Intent(Intent.ACTION_VIEW, Uri.parse(authUrl)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    ctx.startActivity(open)
                    while (true) {
                        val s = ss.accept()
                        s.use { sock ->
                            val line = sock.getInputStream().bufferedReader().readLine() ?: ""
                            val path = line.split(" ").getOrNull(1) ?: "/"
                            val page = "<!doctype html><meta name=viewport content='width=device-width'>" +
                                "<body style='font:16px system-ui;padding:24px'><h2>Auto-Book</h2>" +
                                "<p>Done. You can go back to the Auto-Book app.</p></body>"
                            val body = page.toByteArray()
                            sock.getOutputStream().apply {
                                write(("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\n" +
                                    "Content-Length: ${body.size}\r\nConnection: close\r\n\r\n").toByteArray())
                                write(body); flush()
                            }
                            if (path.contains("code=") || path.contains("error=")) {
                                result.put("url", REDIRECT.trimEnd('/') + path)
                                // Bring the app back to the front.
                                ctx.startActivity(Intent(ctx, MainActivity::class.java)
                                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
                                return@use
                            }
                        }
                        if (result.has("url")) break
                    }
                }
            } catch (e: SocketTimeoutException) {
                result.put("error", "The sign-in timed out.")
            } catch (e: Exception) {
                if (!result.has("url")) result.put("error", "The sign-in did not finish: ${e.message}")
            } finally { server = null }
            done(result)
        }
    }
}
