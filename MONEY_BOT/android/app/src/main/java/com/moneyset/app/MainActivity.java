package com.moneyset.app;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.*;
import org.json.JSONObject;
import java.time.YearMonth;

/** Giao diện Java native kế thừa các luồng Chat/Stats/Budget/Bills của FE Kotlin.
 * Activity chỉ thu thập input, hiển thị output. API Python quyết định nghiệp vụ.
 */
public class MainActivity extends Activity {
    private static final String EXPENSE_TAB = "Thêm khoản chi";
    ApiClient api;
    ReceiptCapture receipts;
    LinearLayout root, content;
    TextView status;
    String tab = EXPENSE_TAB, month = YearMonth.now().toString();
    JSONObject chat;
    final String[] categories = {"food", "shopping", "transport", "utilities", "entertainment", "other"};
    final String[] labels = {"Ăn uống", "Tiêu dùng/Mua sắm", "Đi lại", "Hóa đơn tiện ích", "Giải trí", "Khác"};
    interface Action { void run() throws Exception; }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        receipts = (ReceiptCapture) getLastNonConfigurationInstance();
        if (receipts == null) receipts = new ReceiptCapture(saved);
        api = receipts.attach(this);
        if (saved != null) { tab = saved.getString("tab", EXPENSE_TAB); if(tab.equals("Chat"))tab=EXPENSE_TAB; month = saved.getString("month", month); }
        if (api.token().isEmpty()) login(); else shell();
    }
    @Override protected void onSaveInstanceState(Bundle out) {
        out.putString("tab", tab); out.putString("month", month); receipts.save(out); super.onSaveInstanceState(out);
    }
    @Override public Object onRetainNonConfigurationInstance() { return receipts; }
    @Override protected void onDestroy() {
        receipts.detach(this);
        super.onDestroy();
    }
    int dp(int value) { return UiHelpers.dp(this, value); }
    void run(Action action) { UiHelpers.run(this, action); }
    LinearLayout column() { return UiHelpers.column(this); }
    void baseScreen() { UiHelpers.baseScreen(this); }
    TextView text(LinearLayout parent, String value, int size) { return UiHelpers.text(this, parent, value, size); }
    Button button(LinearLayout parent, String label, Action action) { return UiHelpers.button(this, parent, label, action); }
    EditText input(LinearLayout parent, String label, String value, boolean numeric) { return UiHelpers.input(this, parent, label, value, numeric); }
    void scroll() { UiHelpers.scroll(this); }
    String value(EditText e) { return UiHelpers.value(this, e); }
    long amount(EditText e) { return UiHelpers.amount(this, e); }
    String money(long n) { return UiHelpers.money(this, n); }
    String label(String cid) { return UiHelpers.label(this, cid); }
    String alert(String code) { return UiHelpers.alert(this, code); }
    void error(String message) { UiHelpers.error(this, message); }
    void login() { AuthScreen.login(this); }
    void shell() {
        buildShell();
        if (!receipts.resume()) load();
    }
    private void buildShell() {
        baseScreen();
        scroll(); UiHelpers.navigation(this);
    }
    void refresh() {
        if (!api.pending()) { load(); return; }
        if (api.pendingReceipt()) receipts.retry();
        else api.retry(result -> load(), this::error);
    }
    void renderReceipt(JSONObject state) throws Exception {
        if (!EXPENSE_TAB.equals(tab)) {
            tab = EXPENSE_TAB;
            buildShell();
        }
        renderChat(state);
        UiHelpers.warningStatus(this, state.optString("ocr_text").trim().isEmpty()
            ? "Không đọc được văn bản. Hãy thử ảnh rõ hơn."
            : state.optString("ocr_note", "Kiểm tra kết quả OCR trước khi lưu."));
    }
    void load() {
        if(api.isBusy()) { error("Đang xử lý, vui lòng chờ."); return; }
        content.removeAllViews(); UiHelpers.warningStatus(this, api.pending() ? "Có yêu cầu đang chờ kiểm tra kết quả." : "");
        switch (tab) {
            case "Thêm khoản chi": api.call("GET", "/chat/android", null, r -> renderChat((JSONObject) r), this::error); break;
            case "Thống kê": stats(); break;
            case "Ngân sách": budget(); break;
            case "Hóa đơn": bills(); break;
            default: account();
        }
    }
    void monthPicker() { UiHelpers.monthPicker(this); }
    void chatAction(JSONObject action) { ChatScreen.chatAction(this, action); }
    JSONObject draftAction(String kind, JSONObject draft) throws Exception { return ChatScreen.draftAction(this, kind, draft); }
    void renderChat(JSONObject state) throws Exception { ChatScreen.renderChat(this, state); }
    Spinner categoryPicker(LinearLayout box, String selected) { return UiHelpers.categoryPicker(this, box, selected); }
    String selected(Spinner spinner) throws Exception { return UiHelpers.selected(this, spinner); }
    void formDialog(String title, LinearLayout box, Action save) { UiHelpers.formDialog(this, title, box, save); }
    void draftForm(JSONObject draft) throws Exception { ChatScreen.draftForm(this, draft); }
    @Override protected void onActivityResult(int request,int result,Intent data) {
        super.onActivityResult(request,result,data);
        if (request == DemoConfig.PICK) {
            if (result == RESULT_OK && data != null && data.getData() != null)
                run(() -> DemoConfig.install(this, data.getData()));
            return;
        }
        if(request==102&&result==RESULT_OK&&data!=null){
            java.util.ArrayList<String> words=data.getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
            if(words!=null&&!words.isEmpty())run(()->chatAction(new JSONObject().put("action","send").put("text",words.get(0))));
            return;
        }
        receipts.receive(request, result, data);
    }
    void showAlerts(JSONObject overview) throws Exception { UiHelpers.showAlerts(this, overview); }
    void stats() { StatsScreen.stats(this); }
    void transactionForm(JSONObject row) throws Exception { TransactionEditor.transactionForm(this, row); }
    void budget() { BudgetScreen.budget(this); }
    void bills() { BillsScreen.bills(this); }
    void billForm() { BillsScreen.billForm(this); }
    void payForm(JSONObject row) throws Exception { BillsScreen.payForm(this, row); }
    void account() { AuthScreen.account(this); }
}
