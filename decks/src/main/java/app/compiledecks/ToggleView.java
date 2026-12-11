package app.compiledecks;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

/** Kleiner Ein/Aus-Schalter in der Farbe der jeweiligen Box. */
final class ToggleView extends View {

    interface Listener {
        void onToggle(ToggleView view, boolean checked);
    }

    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF track = new RectF();
    private final int color;
    private final float density;
    private boolean checked;
    private float pos;
    private Listener listener;
    private ValueAnimator anim;

    ToggleView(Context context, int color) {
        super(context);
        this.color = color;
        this.density = context.getResources().getDisplayMetrics().density;
        setClickable(true);
        setOnClickListener(new OnClickListener() {
            @Override
            public void onClick(View v) {
                setChecked(!checked, true);
                if (listener != null) listener.onToggle(ToggleView.this, checked);
            }
        });
    }

    void setListener(Listener l) {
        listener = l;
    }

    boolean isChecked() {
        return checked;
    }

    void setChecked(boolean c, boolean animate) {
        if (anim != null) anim.cancel();
        checked = c;
        float target = c ? 1f : 0f;
        if (!animate) {
            pos = target;
            invalidate();
            return;
        }
        anim = ValueAnimator.ofFloat(pos, target);
        anim.setDuration(160);
        anim.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() {
            @Override
            public void onAnimationUpdate(ValueAnimator a) {
                pos = (Float) a.getAnimatedValue();
                invalidate();
            }
        });
        anim.start();
    }

    @Override
    protected void onMeasure(int w, int h) {
        setMeasuredDimension(Math.round(48 * density), Math.round(30 * density));
    }

    @Override
    protected void onDraw(Canvas c) {
        float w = getWidth();
        float h = getHeight();
        float r = h / 2f;
        track.set(0, 0, w, h);
        paint.setColor(lerp(0xFF3A3B48, color, pos));
        c.drawRoundRect(track, r, r, paint);
        paint.setColor(0xFFFFFFFF);
        float inset = 3 * density;
        float cx = r + (w - 2 * r) * pos;
        c.drawCircle(cx, r, r - inset, paint);
    }

    private static int lerp(int a, int b, float t) {
        return Color.rgb(
                Math.round(Color.red(a) + (Color.red(b) - Color.red(a)) * t),
                Math.round(Color.green(a) + (Color.green(b) - Color.green(a)) * t),
                Math.round(Color.blue(a) + (Color.blue(b) - Color.blue(a)) * t));
    }
}
