package com.derekzhou.lab;

import android.app.Activity;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileWriter;
import java.io.IOException;
import java.io.InputStream;
import java.io.Writer;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Pattern;

/**
 * A bare WebView, standing in for an app's in-app browser. It loads the URL it is given and, every second for the
 * first 30 s and every 5 s after, reads the probe's on-screen readout (the last pre in the body) by
 * evaluateJavascript. Each reading goes to logcat (tag DZLAB) and to wv-TAG.txt in the app's external files folder.
 * Extras: url, tag (cold or return), secs (how long to keep reading). It also injects assets/observe.js as each page
 * starts, and logs its readout (window.__dz: the boot by stage, the GPU-side waits, the counts) as a "dz" line.
 */
public class LabActivity extends Activity {
  static final String TAG = "DZLAB";
  static final String READ = "(function(){var p=document.querySelectorAll('body>pre');"
      + "return p.length?p[p.length-1].textContent:'(no readout yet)';})()";
  static final String GL = "(function(){try{var g=document.createElement('canvas').getContext('webgl'),"
      + "e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_VENDOR_WEBGL)+' | '"
      + "+g.getParameter(e.UNMASKED_RENDERER_WEBGL);}catch(x){return 'no renderer: '+x;}})()";

  static final String DZ = "JSON.stringify(window.__dz||null)";
  String observe = "";
  final Handler h = new Handler(Looper.getMainLooper());
  /* (SPEED, 2026-12-23) an A/B of the world's script on the live page (its stills and sidecars, which a preview lacks):
     the extra "world" is a world.js URL, fetched before the visit and served from memory in place of the page's own
     world.<hash>.js (both arms of an A/B are served so, live's own as A). The extra "clear" deletes the WebView's data
     and caches first (its HTTP and code caches and its GPU shader cache): a cold visit each time */
  static final Pattern WORLD = Pattern.compile("^/world\\.[0-9a-f]{8}\\.js$");
  byte[] world;
  String pageHost;
  WebView w;
  Writer out;
  long t0, secs;
  boolean glDone;

  void log(String s) {
    String line = (SystemClock.uptimeMillis() - t0) + " ms  " + s;
    Log.i(TAG, "webview " + line);
    try { out.write(line + "\n"); out.flush(); } catch (IOException e) { /* logcat has it */ }
  }

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    t0 = SystemClock.uptimeMillis();
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    String url = getIntent().getStringExtra("url"), tag = getIntent().getStringExtra("tag");
    secs = getIntent().getLongExtra("secs", 75);
    try { out = new FileWriter(new File(getExternalFilesDir(null), "wv-" + tag + ".txt"), true); }
    catch (IOException e) { throw new RuntimeException(e); }
    try (InputStream in = getAssets().open("observe.js")) {   // (the boot observer: assets/observe.js)
      ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
      while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
      observe = o.toString("UTF-8");
    } catch (IOException e) { throw new RuntimeException(e); }
    if (getIntent().getBooleanExtra("clear", false)) { wipe(new File(getDataDir(), "app_webview")); wipe(getCacheDir()); log("cleared the WebView's data and caches"); }
    String wurl = getIntent().getStringExtra("world");
    pageHost = android.net.Uri.parse(url).getHost();
    if (wurl != null && !wurl.isEmpty()) {
      final String[] err = { null };
      Thread t = new Thread(() -> { try { world = fetch(wurl); } catch (IOException e) { err[0] = e.toString(); } });
      t.start(); try { t.join(30000); } catch (InterruptedException e) { /* on */ }
      log(world != null ? "world " + wurl + " (" + world.length + " B, served from memory)" : "world " + wurl + " not fetched: " + err[0]);
    }
    w = new WebView(this);
    WebSettings s = w.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);   // (as Chrome: muted video autoplays)
    w.setWebViewClient(new WebViewClient() {
      @Override public void onPageStarted(WebView v, String u, Bitmap f) { log("page started " + u); v.evaluateJavascript(observe, null); }
      @Override public void onPageFinished(WebView v, String u) { log("page finished " + u); }
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (world == null || !pageHost.equals(r.getUrl().getHost()) || !WORLD.matcher(r.getUrl().getPath()).matches()) return null;
        return new WebResourceResponse("text/javascript", "utf-8", new ByteArrayInputStream(world));
      }
    });
    setContentView(w);
    PackageInfo p = WebView.getCurrentWebViewPackage();
    log("visit " + tag + ", " + url + ", WebView " + (p == null ? "?" : p.packageName + " " + p.versionName));
    log("ua " + s.getUserAgentString());
    w.loadUrl(url);
    h.postDelayed(this::poll, 1000);
  }

  void poll() {
    long el = SystemClock.uptimeMillis() - t0;
    w.evaluateJavascript(READ, v -> log("probe " + v));
    w.evaluateJavascript(DZ, v -> log("dz " + v));
    if (!glDone && el > 20000) { glDone = true; w.evaluateJavascript(GL, v -> log("gl " + v)); }
    if (el < secs * 1000) h.postDelayed(this::poll, el < 30000 ? 1000 : 5000);
    else log("done");
  }

  static byte[] fetch(String u) throws IOException {
    HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
    try (InputStream in = c.getInputStream()) {
      ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n;
      while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
      return o.toByteArray();
    } finally { c.disconnect(); }
  }

  static void wipe(File f) {
    File[] k = f.listFiles();
    if (k != null) for (File x : k) { wipe(x); x.delete(); }
  }

  @Override protected void onDestroy() {
    h.removeCallbacksAndMessages(null);
    try { out.close(); } catch (IOException e) { /* closing */ }
    super.onDestroy();
  }
}
