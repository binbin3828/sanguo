package com.sanguo.baye2;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ASSET_HOST = "appassets.androidplatform.net";
    private static final String ASSET_ROOT = "/game/";
    private static final int OPEN_SAVE = 1;
    private static final int CREATE_SAVE = 2;
    private ValueCallback<Uri[]> fileSelection;
    private String pendingExport;
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state != null) pendingExport = state.getString("pendingExport");

        FrameLayout screen = new FrameLayout(this);
        screen.setBackgroundColor(getColor(R.color.game_background));
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            screen.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets safe = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()
                );
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.game_background));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.setWebViewClient(new LocalGameClient());
        web.setWebChromeClient(new SaveFileChooser());
        web.addJavascriptInterface(new SaveFiles(), "AndroidSaveFiles");
        web.addJavascriptInterface(new BattleView(), "AndroidBattleView");

        screen.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(screen);
        web.loadUrl("https://" + ASSET_HOST + ASSET_ROOT + "index.html");
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        if (pendingExport != null) state.putString("pendingExport", pendingExport);
        super.onSaveInstanceState(state);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == OPEN_SAVE && fileSelection != null) {
            ValueCallback<Uri[]> selection = fileSelection;
            fileSelection = null;
            selection.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
        }
        if (request == CREATE_SAVE) {
            String contents = pendingExport;
            pendingExport = null;
            Uri destination = result == RESULT_OK && data != null ? data.getData() : null;
            if (destination != null && contents != null) {
                try (OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
                    if (output == null) throw new IOException("No output stream");
                    output.write(contents.getBytes(StandardCharsets.UTF_8));
                    notifyUser("存档已导出。");
                } catch (IOException | SecurityException error) {
                    notifyUser("无法写入存档文件。");
                }
            }
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.bayeBack && window.bayeBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    private void notifyUser(String message) {
        Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
    }

    private static boolean isGameAsset(Uri uri) {
        String path = uri.getPath();
        if (!"https".equals(uri.getScheme()) || !ASSET_HOST.equals(uri.getHost()) ||
            uri.getPort() != -1 || path == null || !path.startsWith(ASSET_ROOT)) return false;
        for (String segment : uri.getPathSegments()) {
            if (".".equals(segment) || "..".equals(segment) || segment.contains("/") || segment.contains("\\")) return false;
        }
        return true;
    }

    private final class LocalGameClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !isGameAsset(request.getUrl());
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if ("data".equals(uri.getScheme())) return null;
            if (!isGameAsset(uri) || !"GET".equals(request.getMethod())) return errorResponse(403, "Forbidden");
            String relative = uri.getPath().substring(ASSET_ROOT.length());
            if (relative.isEmpty()) relative = "index.html";
            int dot = relative.lastIndexOf('.');
            String extension = dot >= 0 ? relative.substring(dot + 1) : "";
            String mime;
            switch (extension) {
                case "js": mime = "text/javascript"; break;
                case "xml": mime = "application/xml"; break;
                case "svg": mime = "image/svg+xml"; break;
                case "woff2": mime = "font/woff2"; break;
                case "webp": mime = "image/webp"; break;
                case "mp3": mime = "audio/mpeg"; break;
                default: mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension);
            }
            if (mime == null) mime = "application/octet-stream";
            String charset = mime.startsWith("text/") || mime.endsWith("xml") ? "UTF-8" : null;
            try {
                return new WebResourceResponse(mime, charset, 200, "OK",
                    Collections.singletonMap("Cache-Control", "no-store"), getAssets().open("www/" + relative));
            } catch (IOException error) {
                return errorResponse(404, "Not Found");
            }
        }

        private WebResourceResponse errorResponse(int status, String reason) {
            return new WebResourceResponse("text/plain", "UTF-8", status, reason, Collections.emptyMap(),
                new ByteArrayInputStream(reason.getBytes(StandardCharsets.UTF_8)));
        }
    }

    private final class SaveFileChooser extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> selection, FileChooserParams params) {
            if (fileSelection != null) fileSelection.onReceiveValue(null);
            fileSelection = selection;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            try {
                startActivityForResult(intent, OPEN_SAVE);
            } catch (ActivityNotFoundException error) {
                fileSelection = null;
                selection.onReceiveValue(null);
                notifyUser("手机上没有可用的文件选择器。");
            }
            return true;
        }
    }

    public final class BattleView {
        @JavascriptInterface
        public void setLandscape(boolean wide) {
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                int orientation = wide ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                    : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
                if (getRequestedOrientation() != orientation) setRequestedOrientation(orientation);
            });
        }
    }

    public final class SaveFiles {
        @JavascriptInterface
        public void exportSave(String filename, String contents) {
            runOnUiThread(() -> {
                if (pendingExport != null) return;
                pendingExport = contents;
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, filename);
                try {
                    startActivityForResult(intent, CREATE_SAVE);
                } catch (ActivityNotFoundException error) {
                    pendingExport = null;
                    notifyUser("手机上没有可用的文件选择器。");
                }
            });
        }
    }
}
