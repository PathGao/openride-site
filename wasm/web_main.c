/* Browser host for the openride firmware UI and core (WebAssembly). Same code as the PC simulator
 * (openride firmware/sim): ui/, core/ and the simulator's world and replay, with the screen rendered into a
 * framebuffer that the page copies to a canvas and the light edge returned as 12 logical pixels.
 * The page drives time: web_tick(dt) once per animation frame. */
#include <emscripten.h>
#include <math.h>
#include <stdio.h>
#include <string.h>
#include "lvgl.h"
#include "sim.h"
#include "ui_internal.h"
#include "audio.h"
#include "cue.h"
#include "model.h"
#include "agents_md.h"
#include "ui_fields.h"

static ui_model_t m;
static rec_t rec;
static ui_t *u;
static lv_display_t *disp;
static uint16_t fb[UI_PX_W_MAX * UI_PX_H_MAX];
static int W, H;
static uint32_t vt, save_due, ride_ms;
static sim_replay_t *rp;
static double speed = 4;
static bool booted, paused;
static light_t light;
static light_px_t edge[LIGHT_NL];
static float edge_out[LIGHT_NL * 4];
static cue_t cues;
static audio_t audio;
static int demo = -1;                     /* animation the page asked for: the cues leave the light alone until demo_end */
static uint32_t demo_end;

static uint32_t vtick(void) { return vt; }
static void flush(lv_display_t *d, const lv_area_t *a, uint8_t *px) { lv_display_flush_ready(d); }

static void apply(rec_actions_t a, uint32_t now)
{
    if (rp) sim_replay_actions(rp, &a, &m, u, now);
    if (a.save) save_due = (now + 800) | 1;
    if (a.usb) { m.storage = UI_STO_USB; m.usb_saved_ride = save_due != 0 || a.save; }
    if (a.stopped) ui_storage_stopped(u, now);
}

static void owner(uint32_t now)
{
    apply(ui_take_rec_actions(u), now);
    if (ui_take_stop_nav(u)) { m.nav = UI_NAV_NONE; m.route_n = 0; m.turn_dist_m = NAN; }
    if (save_due && (int32_t)(now - save_due) >= 0) {
        rec_actions_t a;
        if (rec_step(&rec, REC_EV_SAVED, &a)) apply(a, now);
        save_due = 0;
        ui_refresh(u);
    }
}

static void cues_tick(uint32_t dt)
{
    cue_in_t ci;
    cue_out_t co;
    ui_cue_in(u, &ci);
    cue_step(&cues, &ci, &co);
    if (demo >= 0 && (int32_t)(vt - demo_end) >= 0) { light_stop(&light, demo); demo = -1; }
    if (demo < 0) cue_apply_light(&co, &light);
    if (co.night_changed) light_set_night(&light, ci.night);
    (void)ui_take_key_action(u);
    light_step(&light, dt, edge);
}

/* w x h: 240x320 or 320x480. replay: drive the screen from the synthetic ride instead of the mockup numbers. */
EMSCRIPTEN_KEEPALIVE int web_init(int w, int h, int replay)
{
    W = w; H = h;
    lv_init();
    lv_tick_set_cb(vtick);
    if (!sim_load_full_font("/fonts", W)) return 1;
    disp = lv_display_create(W, H);
    lv_display_set_color_format(disp, LV_COLOR_FORMAT_RGB565);
    lv_display_set_buffers(disp, fb, NULL, (uint32_t)(W * H * 2), LV_DISPLAY_RENDER_MODE_DIRECT);
    lv_display_set_flush_cb(disp, flush);
    sim_fixture(&m);
    rec_init(&rec);
    light_init(&light);
    cue_init(&cues);
    audio_init(&audio);
    u = ui_create(disp, &m, &rec);
    if (sim_map_open("/map/macau.map", &m)) ui_set_map_vec(u, sim_map_draw, NULL);
    if (replay) {
        if (!(rp = sim_replay_open("/replay/synthetic"))) return 2;
        for (int i = 0; i < UI_F_COUNT; i++) m.val[i] = NAN;
        memset(m.stale_mask, 0, sizeof m.stale_mask);
        m.n_laps = 0; m.climb_count = 0;
        ui_layout_default(&m.layout);
        m.nav = UI_NAV_ACTIVE;
        for (int k = 0; k < UI_SENS_N; k++) m.sens[k] = UI_SENS_UNPAIRED;   /* see web_tick */
    }
    ui_refresh(u);
    return 0;
}

/* Advance dt ms of page time; returns 0 while the replay runs, 1 when it ended (the page restarts the module). */
EMSCRIPTEN_KEEPALIVE int web_tick(int dt)
{
    int ended = 0;
    for (int left = dt; left > 0; left -= 50) {
        uint32_t step = left > 50 ? 50 : (uint32_t)left;
        vt += step;
        if (!booted && vt > 1500) { ui_boot_done(u, vt); booted = true; ui_refresh(u); }
        if (rp && booted && !paused) {
            uint32_t was_s = ride_ms / 1000;
            ride_ms += (uint32_t)(step * speed);
            /* The synthetic replay has gaps in its heart rate and power. On the device a gap raises "心率带已断开"
             * and the like over the data; on the site those banners sat over the numbers in every picture. So
             * before the replay writes a new second the UI is told the sensors are not paired: whatever the replay
             * then sets starts from "not paired", which raises no banner. Only on those steps: the replay writes
             * once per ride second, and "not paired" left in between showed the heart rate as "--" (it flickered). */
            if (ride_ms / 1000 != was_s) {
                bool seen = false;
                for (int k = 0; k < UI_SENS_N; k++) if (m.sens[k] != UI_SENS_UNPAIRED) { m.sens[k] = UI_SENS_UNPAIRED; seen = true; }
                if (seen) ui_refresh(u);
            }
            if (!sim_replay_run(rp, ride_ms / 1000.0, &m, &rec, u, vt)) ended = 1;
        }
        ui_tick(u, vt);
        owner(vt);
        cues_tick(step);
    }
    lv_timer_handler();
    bool night = ui_is_night(u);
    for (int i = 0; i < LIGHT_NL; i++) {
        edge_out[4 * i] = edge[i].r; edge_out[4 * i + 1] = edge[i].g; edge_out[4 * i + 2] = edge[i].b;
        edge_out[4 * i + 3] = edge[i].v * (night ? light_def.night_scale : 1);
    }
    return ended;
}

EMSCRIPTEN_KEEPALIVE uint16_t *web_fb(void) { return fb; }
EMSCRIPTEN_KEEPALIVE float *web_edge(void) { return edge_out; }
EMSCRIPTEN_KEEPALIVE void web_key(int k, int down) { ui_key(u, (ui_key_t)k, down != 0, vt); }
EMSCRIPTEN_KEEPALIVE void web_speed(double s) { speed = s; }
EMSCRIPTEN_KEEPALIVE void web_pause(int p) { paused = p != 0; }
EMSCRIPTEN_KEEPALIVE double web_ride_s(void) { return ride_ms / 1000.0; }

/* Scheme: 0 auto, 1 day, 2 night (the simulator's N key). */
EMSCRIPTEN_KEEPALIVE void web_scheme(int s) { m.scheme = s; ui_refresh(u); }

/* Play one animation of light-animations.json by id with its defaults (and preset, "" = none). -1: unknown id. */
EMSCRIPTEN_KEEPALIVE int web_light(const char *id, const char *preset)
{
    for (int i = 0; i < LIGHT_N_ALL; i++)
        if (light_anims[i].id && !strcmp(light_anims[i].id, id)) {
            light_params_t p = light_params(i, preset && *preset ? preset : NULL);
            uint32_t total = light_total_ms(&light_anims[i], &p);
            if (demo >= 0 && demo != i) light_stop(&light, demo);
            light_trigger(&light, i, &p);
            demo = i;
            demo_end = vt + (total < 6000 ? total + 200 : 6000);   /* loops: 6 s */
            return i;
        }
    return -1;
}

/* ---- the ride model (core/model.c) on its own, for the interactive section ---- */
static model_t rm;
static float rm_out[9];

/* cp, W' (J), ftp, base target power; a 2 x 11 drivetrain, 700x28c. */
EMSCRIPTEN_KEEPALIVE void web_model_init(int cp, int wprime, int ftp, int base)
{
    model_params_t p = { 0 };
    p.coach = (coach_params_t){ COACH_PARAMS_VERSION, 0, (uint16_t)cp, (uint32_t)wprime, (uint16_t)ftp };
    p.base_w = (uint16_t)base;
    p.n_front = 2; p.chainrings[0] = 34; p.chainrings[1] = 50;
    static const uint8_t cogs[11] = { 32, 28, 25, 22, 20, 18, 16, 15, 14, 12, 11 };
    p.n_rear = 11; memcpy(p.cogs, cogs, sizeof cogs);
    p.wheel_m = 2.096f;
    p.habit_rpm = 88;
    model_init(&rm, &p);
}

/* The model's state as bytes (model_t has no pointers): the page copies it into the next module when the hero restarts. */
EMSCRIPTEN_KEEPALIVE model_t *web_model_state(void) { return &rm; }
EMSCRIPTEN_KEEPALIVE int web_model_size(void) { return (int)sizeof rm; }

/* One second of riding. Returns { W'bal J, zone, target lo, target hi, shift dir, front, rear, target cadence, state }. */
EMSCRIPTEN_KEEPALIVE float *web_model_step(float power, float cadence, float speed_mps, float grade, float grade_ahead)
{
    model_in_t in = { true, cadence > 0, speed_mps > 0, power, cadence, speed_mps, grade, grade_ahead, 0, 0 };
    model_out_t o;
    model_step(&rm, &in, &o);
    float r[9] = { o.wbal_j, o.zone, o.target_lo_w, o.target_hi_w, o.dir, o.front, o.rear, o.target_cadence_rpm, rm.st };
    memcpy(rm_out, r, sizeof r);
    return rm_out;
}

/* "name	value	unit" of a field by layout key (fields.def), formatted the way the screen shows it; "" when unknown. */
EMSCRIPTEN_KEEPALIVE const char *web_field(const char *key)
{
    static char buf[48];
    int f = ui_field_by_key(key);
    if (f < 0) return "";
    const char *unit = ui_fields[f].unit;   /* ui_field_format only replaces it (turn distance m -> km) */
    char v[32];
    ui_field_format((ui_field_t)f, m.val[f], v, sizeof v, &unit);
    snprintf(buf, sizeof buf, "%s\t%s\t%s", ui_fields[f].name, v, unit ? unit : "");
    return buf;
}

/* The /AGENTS.md the device writes on its USB disk (core/agents_md.c). */
EMSCRIPTEN_KEEPALIVE const char *web_agents_md(void)
{
    static char buf[16384];
    agents_md_info_t info = { "fw-v0.1.0", "2026-12-01T08:00:00Z", 3 };
    return agents_md_write(buf, sizeof buf, &info) ? buf : "";
}

/* A plugin alert card as a phone App would send it (PROTOCOL plugin alert): title, text, shown for display_s. */
EMSCRIPTEN_KEEPALIVE void web_plugin_alert(const char *title, const char *text, int display_s)
{
    ui_plugin_alert(u, 1, UI_ALERT_WARNING, title, text, (uint32_t)display_s, vt);
}

/* The two global light safety rules (at most 3 flashes per second, no red-blue alternation): 0 = ok, else LIGHT_BAD_* bits. */
EMSCRIPTEN_KEEPALIVE int web_light_validate(const char *id)
{
    for (int i = 0; i < LIGHT_N_ALL; i++)
        if (light_anims[i].id && !strcmp(light_anims[i].id, id)) return (int)light_validate(&light_anims[i]);
    return -1;
}
