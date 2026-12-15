package com.moneyset.app;
import android.content.SharedPreferences;
/** Existing session keys retained for installed clients. */
final class SessionPreferences {
    private final SharedPreferences prefs;
    SessionPreferences(SharedPreferences prefs) { this.prefs = prefs; }
    String base() { return prefs.getString("base", BuildConfig.DEFAULT_API_BASE); }
    String token() { return prefs.getString("token", ""); }
    String email() { return prefs.getString("email", ""); }
    void clearLogin() { prefs.edit().remove("token").remove("email").commit(); }
}
