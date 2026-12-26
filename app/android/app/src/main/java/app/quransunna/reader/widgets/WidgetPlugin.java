package app.quransunna.reader.widgets;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Мост с приложением: принимает данные для виджетов и сообщает, на какой виджет нажали. */
@CapacitorPlugin(name = "Widgets")
public class WidgetPlugin extends Plugin {
    @PluginMethod
    public void set(PluginCall call) {
        Widgets.save(getContext(), call.getString("json", "{}"));
        Widgets.updateAll(getContext());
        call.resolve();
    }

    @Override
    public void load() {
        open(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        open(intent);
    }

    private void open(Intent intent) {
        if (intent == null) return;
        String route = intent.getStringExtra(Widgets.EXTRA_ROUTE);
        if (route == null) return;
        intent.removeExtra(Widgets.EXTRA_ROUTE);
        JSObject data = new JSObject();
        data.put("route", route);
        notifyListeners("route", data, true); // true — дождаться, пока приложение подпишется
    }
}
