package com.moneyset.app;

import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import org.json.JSONObject;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManagerFactory;

final class DemoConfig {
    static final int PICK = 104;
    private static final int MAX_BYTES = 16384;
    final String base, accessKey, ca;

    private DemoConfig(String base, String accessKey, String ca) {
        this.base = base;
        this.accessKey = accessKey;
        this.ca = ca;
    }

    static void choose(MainActivity host) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
            .setType("text/plain");
        host.startActivityForResult(intent, PICK);
    }

    static void install(MainActivity host, Uri uri) throws Exception {
        if (host.api.isBusy() || host.api.pending()) {
            throw new IOException("Hãy hoàn tất yêu cầu đang chờ trước khi đổi cấu hình.");
        }
        DemoConfig config;
        try (InputStream stream = host.getContentResolver().openInputStream(uri)) {
            if (stream == null) throw new IOException("Không đọc được tệp.");
            config = parse(stream);
        } catch (Exception e) {
            throw new IOException("Tệp cấu hình Money Bot không hợp lệ hoặc đã hết hạn.", e);
        }
        if (ApiClient.hosted() && !config.base.startsWith("https://")) {
            throw new IOException("Máy chủ demo cần dùng HTTPS.");
        }
        host.api.configure(config);
        if (host.api.token().isEmpty()) host.login();
        else host.shell();
    }

    static DemoConfig parse(InputStream stream) throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[2048];
        for (int count; (count = stream.read(buffer)) != -1;) {
            if (bytes.size() + count > MAX_BYTES) throw new IOException("Configuration is too large");
            bytes.write(buffer, 0, count);
        }
        JSONObject json = new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8));
        URI base = new URI(json.getString("api_base"));
        String accessKey = json.optString("demo_key", "");
        String ca = json.optString("ca_der", "");
        boolean https = "https".equals(base.getScheme());
        if (base.getHost() == null || base.getUserInfo() != null || base.getQuery() != null || base.getFragment() != null
                || !("/api".equals(base.getPath()) || "/api/".equals(base.getPath()))
                || (!https && (!"http".equals(base.getScheme()) || !accessKey.isEmpty() || !ca.isEmpty()))
                || (!accessKey.isEmpty() && !accessKey.matches("[A-Za-z0-9_-]{32,128}"))) {
            throw new IOException("Invalid API configuration");
        }
        if (!ca.isEmpty()) certificate(ca);
        return new DemoConfig(base.toASCIIString().replaceAll("/+$", ""), accessKey, ca);
    }

    private static X509Certificate certificate(String encoded) throws Exception {
        byte[] der = Base64.decode(encoded, Base64.DEFAULT);
        X509Certificate certificate = (X509Certificate) CertificateFactory.getInstance("X.509")
            .generateCertificate(new ByteArrayInputStream(der));
        certificate.checkValidity();
        if (certificate.getBasicConstraints() < 0) throw new IOException("Expected a CA certificate");
        return certificate;
    }

    static SSLSocketFactory trust(String ca) throws Exception {
        KeyStore anchors = KeyStore.getInstance(KeyStore.getDefaultType());
        anchors.load(null);
        anchors.setCertificateEntry("moneybot-demo-ca", certificate(ca));
        TrustManagerFactory managers = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        managers.init(anchors);
        SSLContext tls = SSLContext.getInstance("TLS");
        tls.init(null, managers.getTrustManagers(), null);
        return tls.getSocketFactory();
    }
}
