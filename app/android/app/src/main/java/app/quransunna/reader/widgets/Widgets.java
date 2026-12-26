package app.quransunna.reader.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import app.quransunna.reader.MainActivity;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Общее для всех виджетов: данные от приложения, нажатия и обновление. */
final class Widgets {
    static final String EXTRA_ROUTE = "route";
    private static final String PREFS = "widgets";

    static final Class<?>[] ALL = {
        PrayerSmallWidget.class, PrayerWideWidget.class, DailyWidget.class,
        KhatmWidget.class, AzkarWidget.class, ReviewWidget.class,
    };

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void save(Context c, String json) {
        prefs(c).edit().putString("data", json).apply();
    }

    static JSONObject data(Context c) {
        try {
            return new JSONObject(prefs(c).getString("data", "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static String today() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    /** Запись с сегодняшней датой */
    static JSONObject ofToday(JSONArray list) {
        if (list == null) return null;
        String d = today();
        for (int i = 0; i < list.length(); i++) {
            JSONObject o = list.optJSONObject(i);
            if (o != null && d.equals(o.optString("date"))) return o;
        }
        return null;
    }

    /** Нажатие открывает приложение в нужном разделе */
    static PendingIntent open(Context c, String route) {
        Intent i = new Intent(c, MainActivity.class);
        i.setData(Uri.parse("qswidget://open" + route)); // разные адреса — разные PendingIntent
        i.putExtra(EXTRA_ROUTE, route);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void updateAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : ALL) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids.length == 0) continue;
            Intent i = new Intent(c, k);
            i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            c.sendBroadcast(i);
        }
    }

    /** Ближайший намаз после сейчас или null */
    static JSONObject nextPrayer(JSONObject prayer) {
        if (prayer == null) return null;
        JSONArray t = prayer.optJSONArray("times");
        long now = System.currentTimeMillis();
        for (int i = 0; t != null && i < t.length(); i++) {
            JSONObject o = t.optJSONObject(i);
            if (o != null && o.optLong("at") > now) return o;
        }
        return null;
    }

    /** Перерисовать виджеты намаза, когда наступит следующее время (без точных будильников — может опоздать на несколько минут) */
    static void scheduleNext(Context c, Class<?> widget, long at) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        int[] ids = AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, widget));
        if (am == null || ids.length == 0) return;
        Intent i = new Intent(c, widget);
        i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        PendingIntent p = PendingIntent.getBroadcast(c, widget.getName().hashCode(), i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        am.setAndAllowWhileIdle(AlarmManager.RTC, at + 1000, p);
    }
}
