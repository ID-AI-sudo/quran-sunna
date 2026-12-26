package app.quransunna.reader.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import org.json.JSONObject;

/** Основа виджета: берём данные приложения и рисуем. */
abstract class QsWidget extends AppWidgetProvider {
    abstract RemoteViews render(Context c, JSONObject data);

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        RemoteViews v = render(c, Widgets.data(c));
        for (int id : ids) m.updateAppWidget(id, v);
    }
}
