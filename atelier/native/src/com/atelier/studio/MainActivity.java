package com.atelier.studio;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends Activity {
    static final int NATIVE_BUILD = 2;
    WebView web;
    ValueCallback<Uri[]> chooser;
    OutputStream pending; String pendingName, pendingMime; File pendingFile;
    long dlId = -1;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setLongClickable(false);
        web.setOnLongClickListener(new View.OnLongClickListener() { public boolean onLongClick(View v) { return true; } });
        // no extra offscreen layer: the WebView draws straight to the hardware-accelerated window (much smoother canvas)
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    String[] acc = p.getAcceptTypes();
                    java.util.ArrayList<String> mimes = new java.util.ArrayList<String>(); boolean other = false;
                    if (acc != null) for (String a : acc) for (String t : a.split(",")) { t = t.trim(); if (t.length() == 0) continue; if (t.contains("/")) mimes.add(t); else other = true; }
                    if (!other && mimes.size() == 1) i.setType(mimes.get(0));
                    else if (!other && mimes.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
                    if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(i, 77);
                } catch (Exception e) { chooser = null; return false; }
                return true;
            }
        });
        immersive();
        loadApp();
    }

    void loadApp() {
        File upd = new File(getFilesDir(), "app.html");
        SharedPreferences sp = getSharedPreferences("a", 0);
        // a newer APK ships a newer bundled app: drop the stale downloaded copy
        if (sp.getInt("bundledNative", 0) != NATIVE_BUILD) { upd.delete(); sp.edit().putInt("bundledNative", NATIVE_BUILD).apply(); }
        String html = null;
        try {
            java.io.InputStream in = (upd.exists() && upd.length() > 10000) ? new FileInputStream(upd) : getAssets().open("index.html");
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); in.close(); html = bo.toString("UTF-8");
        } catch (Exception e) { html = "<h3>Could not load app</h3>"; }
        // https origin so IndexedDB/localStorage persist and fetch() works for updates
        web.loadDataWithBaseURL("https://atelier.app/", html, "text/html", "UTF-8", null);
    }

    void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }

    @Override protected void onActivityResult(int req, int res, Intent d) {
        if (req == 77 && chooser != null) {
            Uri[] out = null;
            if (res == RESULT_OK && d != null) {
                if (d.getClipData() != null) {
                    int n = d.getClipData().getItemCount(); out = new Uri[n];
                    for (int i = 0; i < n; i++) out[i] = d.getClipData().getItemAt(i).getUri();
                } else if (d.getData() != null) out = new Uri[]{d.getData()};
            }
            chooser.onReceiveValue(out); chooser = null;
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(window.__back?window.__back():false)", new ValueCallback<String>() {
            public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
        });
    }
    @Override protected void onPause() { super.onPause(); web.evaluateJavascript("window.__pause&&window.__pause()", null); }

    void toast(final String m) { runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, m, Toast.LENGTH_SHORT).show(); } }); }

    class Bridge {
        @JavascriptInterface public int nativeBuild() { return NATIVE_BUILD; }
        @JavascriptInterface public void haptic(int ms) {
            try { ((Vibrator) getSystemService(Context.VIBRATOR_SERVICE)).vibrate(ms); } catch (Exception e) {}
        }
        @JavascriptInterface public boolean saveUpdate(String html) {
            try {
                File f = new File(getFilesDir(), "app.html.tmp");
                FileOutputStream o = new FileOutputStream(f); o.write(html.getBytes("UTF-8")); o.close();
                File dst = new File(getFilesDir(), "app.html");
                dst.delete();
                return f.renameTo(dst);
            } catch (Exception e) { return false; }
        }
        @JavascriptInterface public void reload() { runOnUiThread(new Runnable() { public void run() { loadApp(); } }); }
        @JavascriptInterface public void toast(String m) { MainActivity.this.toast(m); }

        // chunked file save into Downloads/Atelier
        @JavascriptInterface public boolean saveBegin(String name, String mime) {
            try {
                pendingName = name; pendingMime = mime; pendingFile = null;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Atelier");
                    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    pending = getContentResolver().openOutputStream(u);
                } else {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "Atelier");
                    dir.mkdirs(); pendingFile = new File(dir, name);
                    pending = new FileOutputStream(pendingFile);
                }
                return true;
            } catch (Exception e) { toast("Save failed: " + e.getMessage()); return false; }
        }
        @JavascriptInterface public boolean saveChunk(String b64) {
            try { pending.write(Base64.decode(b64, Base64.DEFAULT)); return true; } catch (Exception e) { return false; }
        }
        @JavascriptInterface public boolean saveEnd() {
            try { pending.close(); pending = null; toast("Saved to Downloads/Atelier/" + pendingName); return true; }
            catch (Exception e) { return false; }
        }
        @JavascriptInterface public void downloadApk(String url) {
            try {
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                r.setTitle("Atelier update");
                r.setDestinationInExternalFilesDir(MainActivity.this, Environment.DIRECTORY_DOWNLOADS, "Atelier-update.apk");
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                dlId = dm.enqueue(r);
                registerReceiver(new BroadcastReceiver() {
                    public void onReceive(Context c, Intent i) {
                        long id = i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                        if (id != dlId) return;
                        try {
                            DownloadManager d = (DownloadManager) c.getSystemService(Context.DOWNLOAD_SERVICE);
                            Uri u = d.getUriForDownloadedFile(id);
                            Intent in = new Intent(Intent.ACTION_VIEW);
                            in.setDataAndType(u, "application/vnd.android.package-archive");
                            in.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                            c.startActivity(in);
                        } catch (Exception e) { toast("Open the download to install"); }
                    }
                }, new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE));
                toast("Downloading update…");
            } catch (Exception e) { toast("Download failed"); }
        }
    }
}
