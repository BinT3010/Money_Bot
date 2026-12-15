package com.moneyset.app;
import android.content.SharedPreferences;
/** Existing session keys retained for installed clients. */
final class SessionPreferences {
    private final SharedPreferences prefs;
    SessionPreferences(SharedPreferences prefs) { this.prefs = prefs; }
    String base() { return prefs.getString("base", ""); }
    String demoKey() { return prefs.getString("demoKey", ""); }
    String demoCa() { return prefs.getString("demoCa", ""); }
    String token() { return prefs.getString("token", ""); }
    String email() { return prefs.getString("email", ""); }
    void setHostedBase(String address) {
        boolean newServer = !base().equals(address) || !demoCa().isEmpty();
        if (!newServer && demoKey().isEmpty()) return;
        SharedPreferences.Editor edit = prefs.edit().putString("base", address)
            .remove("demoKey").remove("demoCa");
        if (newServer) edit.remove("token").remove("email");
        edit.commit();
    }
    void clearLogin() { prefs.edit().remove("token").remove("email").commit(); }
}
