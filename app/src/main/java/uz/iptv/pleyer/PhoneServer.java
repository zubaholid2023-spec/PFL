package uz.iptv.pleyer;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.security.SecureRandom;
import java.util.Collections;
import org.json.JSONObject;

/**
 * Televizor uchun kichik sahifa: telefon havola yoki faylni uy tarmog'i orqali yuboradi.
 * Faqat QR oynasi ochiq turganda ishlaydi; manzilda tasodifiy kod bor, 20 ta xato urinishdan keyin yopiladi.
 */
class PhoneServer {
    interface Receiver { void got(String json); }

    private static final int MAX = 30 * 1024 * 1024;
    private final ServerSocket socket;
    private final String code, host;
    private final JSONObject labels;
    private final Receiver receiver;
    private int bad;

    PhoneServer(String labels, Receiver receiver) throws Exception {
        this.labels = new JSONObject(labels);
        this.receiver = receiver;
        InetAddress ip = lan();
        if (ip == null) throw new Exception("tarmoq yo'q");
        host = ip.getHostAddress();
        code = String.valueOf(100000 + new SecureRandom().nextInt(900000));
        ServerSocket s;
        try { s = new ServerSocket(8090, 8, ip); } catch (Exception e) { s = new ServerSocket(0, 8, ip); }
        socket = s;
        Thread t = new Thread(() -> {
            while (!socket.isClosed()) {
                try (Socket c = socket.accept()) { c.setSoTimeout(15000); serve(c); } catch (Exception e) { /* keyingi ulanish */ }
            }
        });
        t.setDaemon(true);
        t.start();
    }

    String address() { return "http://" + host + ":" + socket.getLocalPort() + "/" + code; }

    void close() { try { socket.close(); } catch (Exception e) { /* yopilgan */ } }

    private static InetAddress lan() throws Exception {
        InetAddress found = null;
        for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!n.isUp() || n.isLoopback() || n.isVirtual()) continue;
            for (InetAddress a : Collections.list(n.getInetAddresses())) {
                if (!(a instanceof Inet4Address) || !a.isSiteLocalAddress()) continue;
                if (n.getName().startsWith("wlan") || n.getName().startsWith("eth")) return a;
                found = a;
            }
        }
        return found;
    }

    private static String line(InputStream in) throws Exception {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) >= 0 && c != '\n'; ) { if (c != '\r') b.append((char) c); if (b.length() > 8000) throw new Exception("uzun"); }
        return b.toString();
    }

    private void serve(Socket c) throws Exception {
        InputStream in = new BufferedInputStream(c.getInputStream());
        String[] first = line(in).split(" ");
        int length = 0;
        for (String h; !(h = line(in)).isEmpty(); ) if (h.toLowerCase().startsWith("content-length:")) length = Integer.parseInt(h.substring(15).trim());
        if (first.length < 2 || !first[1].equals("/" + code)) {
            send(c, "404 Not Found", "text/plain", "404");
            if (first.length > 1 && !first[1].contains("favicon") && ++bad >= 20) close();
            return;
        }
        if (!first[0].equals("POST")) { send(c, "200 OK", "text/html", page()); return; }
        if (length <= 0 || length > MAX) { send(c, "413 Too Large", "text/plain", "413"); return; }
        ByteArrayOutputStream body = new ByteArrayOutputStream();
        byte[] buf = new byte[32768];
        for (int left = length, n; left > 0 && (n = in.read(buf, 0, Math.min(left, buf.length))) > 0; left -= n) body.write(buf, 0, n);
        String json = body.toString("UTF-8");
        new JSONObject(json); // noto'g'ri bo'lsa xato beradi
        send(c, "200 OK", "text/plain", "ok");
        receiver.got(json);
    }

    private static void send(Socket c, String status, String type, String text) throws Exception {
        byte[] b = text.getBytes("UTF-8");
        OutputStream o = c.getOutputStream();
        o.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "; charset=utf-8\r\nContent-Length: " + b.length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
        o.write(b);
        o.flush();
    }

    private String t(String k) { return labels.optString(k).replace("&", "&amp;").replace("<", "&lt;").replace("\"", "&quot;"); }

    private String page() {
        return "<!DOCTYPE html><html lang=\"" + t("lang") + "\"><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>UZBEKIPTV</title>"
                + "<style>body{margin:0;padding:22px;background:#0a1830;color:#eef4fa;font:17px system-ui,sans-serif}h1{color:#ffb938;font-size:24px}label{display:block;margin:18px 0 6px;color:#c3d3e8}"
                + "input{box-sizing:border-box;width:100%;padding:13px;border-radius:10px;border:2px solid #27457a;background:#10244a;color:#fff;font:inherit}button{width:100%;margin-top:24px;padding:16px;border:0;border-radius:12px;background:#ffb938;color:#1d1300;font:600 18px system-ui}p{color:#4fd6cf;font-size:20px;text-align:center}</style>"
                + "<h1>UZBEKIPTV</h1><form id=f><label for=u>" + t("url") + "</label><input id=u type=url placeholder='https://.../playlist.m3u'><label for=e>" + t("epg") + "</label><input id=e type=url placeholder='https://.../epg.xml.gz'>"
                + "<label for=x>" + t("file") + "</label><input id=x type=file><button>" + t("send") + "</button></form><p id=m role=status data-ok=\"" + t("sent") + "\"></p>"
                + "<script>f.onsubmit=function(ev){ev.preventDefault();var d={url:u.value.trim(),epg:e.value.trim()},x0=x.files[0];if(!d.url&&!d.epg&&!x0)return;"
                + "function go(){m.textContent='…';fetch(location.pathname,{method:'POST',body:JSON.stringify(d)}).then(function(r){m.textContent=r.ok?'✓ '+m.dataset.ok:'✕ '+r.status}).catch(function(){m.textContent='✕'})}"
                + "if(x0){var r=new FileReader();r.onload=function(){d.text=r.result;go()};r.readAsText(x0)}else go()}</script></html>";
    }
}
