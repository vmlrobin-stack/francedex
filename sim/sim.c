// FranceDex - simulation de progression des joueurs gratuits sur le catalogue complet.
// Compile : gcc -O3 -march=native -o sim sim.c -lm      Usage : ./sim simdata.txt [cle=valeur ...]
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <stdint.h>

#define T 6
static int N, ND, NR, *DEP, *TIER, *DREG;
static int *pool[200][T], npool[200][T];          // communes par (département, rareté)
static int *gpool[T], ngpool[T];                  // national
static int *rpool[40][T], nrpool[40][T];          // régional
static int deptot[200], regtot[40];

// Paramètres (modifiables en ligne de commande)
static double ODDS[T] = {50, 28, 15, 5, 1.9, 0.1};
static double RECY[T] = {1, 2, 5, 15, 50, 200};
static double CRAFT[T] = {15, 30, 80, 250, 800, 3000};
static int TARGET_K[T] = {2, 2, 3, 4, 6, 10};
static double FREE_EVERY_H = 2, PACK_PRICE = 100, DEP_REWARD_F = 60, DEP_REWARD_B = 3, REG_REWARD_F = 1500, REG_REWARD_B = 25;
static int FREE_MAX = 12, PER_PACK = 5, GUARANTEE = 1, MISSION_BOOSTERS = 2, MISSION_F = 40, TARGETED = 1;
static int PLAYERS = 40, MAXDAYS = 2500;

static uint64_t rs;
static inline uint64_t xr(void) { rs ^= rs << 13; rs ^= rs >> 7; rs ^= rs << 17; return rs; }
static inline double ur(void) { return (xr() >> 11) * (1.0 / 9007199254740992.0); }
static inline int ri_(int n) { return (int)(ur() * n); }

typedef struct {
  uint8_t *own; int owned; double francs; int bonus; int free; double nextFree;
  int *miss[200][T]; int nmiss[200][T]; int *pos;  // listes de manquantes par (dep, rareté) avec suppression O(1)
  int depOwned[200], regOwned[40]; uint8_t depDone[200], regDone[40];
  int focus; int targetTier; int targetLeft;
} P;

static void own_card(P *p, int c) {
  if (p->own[c]) return;
  p->own[c] = 1; p->owned++;
  int d = DEP[c], t = TIER[c], i = p->pos[c], last = p->miss[d][t][--p->nmiss[d][t]];
  p->miss[d][t][i] = last; p->pos[last] = i;
  p->depOwned[d]++; p->regOwned[DREG[d]]++;
  if (p->depOwned[d] == deptot[d] && !p->depDone[d]) { p->depDone[d] = 1; p->francs += DEP_REWARD_F; p->bonus += DEP_REWARD_B; }
  int r = DREG[d];
  if (p->regOwned[r] == regtot[r] && !p->regDone[r]) { p->regDone[r] = 1; p->francs += REG_REWARD_F; p->bonus += REG_REWARD_B; }
}

static int pick_tier(const double *w) {
  double s = 0; for (int t = 0; t < T; t++) s += w[t];
  double x = ur() * s; for (int t = 0; t < T; t++) { if ((x -= w[t]) < 0) return t; } return T - 1;
}

// zone : -1 national, sinon index de département
static int open_pack(P *p, int zone) {
  int news = 0;
  for (int k = 0; k < PER_PACK; k++) {
    int last = (k >= PER_PACK - GUARANTEE);
    double w[T]; int c = -1;
    if (last) {
      int any = 0;
      for (int t = 0; t < T; t++) {
        int m = 0;
        if (zone < 0) { for (int d = 0; d < ND; d++) m += p->nmiss[d][t]; } else m = p->nmiss[zone][t];
        w[t] = m ? ODDS[t] : 0; any |= m > 0;
      }
      if (any) {
        int t = pick_tier(w);
        if (zone < 0) { // choisit une manquante au hasard au niveau national
          int tot = 0; for (int d = 0; d < ND; d++) tot += p->nmiss[d][t];
          int x = ri_(tot); for (int d = 0; d < ND; d++) { if (x < p->nmiss[d][t]) { c = p->miss[d][t][x]; break; } x -= p->nmiss[d][t]; }
        } else c = p->miss[zone][t][ri_(p->nmiss[zone][t])];
      }
    }
    if (c < 0) {
      for (int t = 0; t < T; t++) w[t] = (zone < 0 ? ngpool[t] : npool[zone][t]) ? ODDS[t] : 0;
      int t = pick_tier(w);
      c = zone < 0 ? gpool[t][ri_(ngpool[t])] : pool[zone][t][ri_(npool[zone][t])];
    }
    if (p->own[c]) p->francs += RECY[TIER[c]]; else { own_card(p, c); news++; }
  }
  return news;
}

static int choose_focus(P *p) {  // département le plus avancé non terminé
  int best = -1; double bv = -1;
  for (int d = 0; d < ND; d++) if (!p->depDone[d]) { double v = (double)p->depOwned[d] / deptot[d] + ur() * 1e-6; if (v > bv) { bv = v; best = d; } }
  return best;
}

static void craft_cheapest(P *p, int dep, double reserve) {
  for (;;) {
    int d = dep >= 0 ? dep : -1, t = -1;
    if (d < 0) { // national : la moins chère où qu'elle soit
      for (int tt = 0; tt < T && t < 0; tt++) for (int dd = 0; dd < ND; dd++) if (p->nmiss[dd][tt]) { t = tt; d = dd; break; }
    } else for (int tt = 0; tt < T; tt++) if (p->nmiss[d][tt]) { t = tt; break; }
    if (t < 0 || p->francs - reserve < CRAFT[t]) return;
    p->francs -= CRAFT[t]; own_card(p, p->miss[d][t][ri_(p->nmiss[d][t])]);
    if (dep >= 0 && p->depDone[dep]) return;
  }
}

// profil : 0 occasionnel, 1 régulier, 2 assidu
static void run(int prof, double *res) {
  P p; memset(&p, 0, sizeof p);
  p.own = calloc(N, 1); p.pos = malloc(sizeof(int) * N);
  for (int d = 0; d < ND; d++) for (int t = 0; t < T; t++) { p.miss[d][t] = malloc(sizeof(int) * (npool[d][t] + 1)); p.nmiss[d][t] = npool[d][t]; memcpy(p.miss[d][t], pool[d][t], sizeof(int) * npool[d][t]); for (int i = 0; i < npool[d][t]; i++) p.pos[pool[d][t][i]] = i; }
  p.free = FREE_MAX; p.bonus = 5; p.focus = ri_(ND);
  int visits = prof == 2 ? 3 : 1; int every = prof == 0 ? 3 : 1;
  double hours = 0; int marks[7] = {0}; double thr[6] = {.1, .25, .5, .75, .9, 1.0};
  int firstDep = 0, firstReg = 0; double earned = 0, f0;
  for (int day = 1; day <= MAXDAYS; day++) {
    if ((day - 1) % every) { hours += 24; continue; }
    int openedToday = 0, newToday = 0, opened_focus = 0;
    for (int v = 0; v < visits; v++) {
      double t = (day - 1) * 24 + 8 + v * (14.0 / visits);
      // recharge des boosters gratuits
      while (p.free < FREE_MAX && p.nextFree <= t) { p.free++; p.nextFree += FREE_EVERY_H; }
      if (p.free >= FREE_MAX) p.nextFree = t + FREE_EVERY_H;
      if (prof > 0 && (p.focus < 0 || p.depDone[p.focus])) p.focus = choose_focus(&p);
      while (p.free > 0 || p.bonus > 0) {
        if (p.free == FREE_MAX) p.nextFree = t + FREE_EVERY_H;
        if (p.free > 0) p.free--; else p.bonus--;
        int z = prof == 0 ? -1 : p.focus;
        f0 = p.francs; newToday += open_pack(&p, z); earned += p.francs - f0; openedToday++; if (z >= 0) opened_focus++;
        if (prof > 0 && p.focus >= 0 && p.depDone[p.focus]) p.focus = choose_focus(&p);
      }
    }
    // missions quotidiennes (accumulables) : ouvrir 3 boosters -> booster ; découvrir 8 communes -> Francs ; 3e mission -> booster
    if (openedToday >= 3) p.bonus += 1;
    if (newToday >= 8) { p.francs += MISSION_F; earned += MISSION_F; }
    if (prof > 0 && openedToday >= 1) p.bonus += MISSION_BOOSTERS - 1;
    // mission ciblée : la commune la plus rare manquante du département travaillé
    if (TARGETED && prof > 0 && p.focus >= 0) {
      int t = -1; for (int tt = T - 1; tt >= 0; tt--) if (p.nmiss[p.focus][tt]) { t = tt; break; }
      if (t >= 0 && opened_focus >= TARGET_K[t]) own_card(&p, p.miss[p.focus][t][ri_(p.nmiss[p.focus][t])]);
    }
    // atelier
    if (prof == 0) { if (p.francs > 300) craft_cheapest(&p, -1, 100); }
    else craft_cheapest(&p, p.focus, prof == 2 ? 0 : 0);
    if (prof == 2) { while (p.francs >= PACK_PRICE * 3) { p.francs -= PACK_PRICE; p.bonus++; } }
    if (!firstDep) for (int d = 0; d < ND; d++) if (p.depDone[d]) { firstDep = day; break; }
    if (!firstReg) for (int r = 0; r < NR; r++) if (p.regDone[r]) { firstReg = day; break; }
    for (int m = 0; m < 6; m++) if (!marks[m] && p.owned >= thr[m] * N) marks[m] = day;
    if (p.owned >= N) break;
  }
  res[0] = firstDep; res[1] = firstReg; for (int m = 0; m < 6; m++) res[2 + m] = marks[m] ? marks[m] : 99999; res[8] = earned / MAXDAYS;
  free(p.own); free(p.pos); for (int d = 0; d < ND; d++) for (int t = 0; t < T; t++) free(p.miss[d][t]);
}

static int cmpd(const void *a, const void *b) { double x = *(double *)a, y = *(double *)b; return (x > y) - (x < y); }

int main(int argc, char **argv) {
  FILE *f = fopen(argv[1], "r"); if (!f) return 1;
  if (fscanf(f, "%d %d %d", &N, &ND, &NR) != 3) return 1;
  DREG = malloc(sizeof(int) * ND); for (int d = 0; d < ND; d++) if (fscanf(f, "%d", &DREG[d]) != 1) return 1;
  DEP = malloc(sizeof(int) * N); TIER = malloc(sizeof(int) * N);
  for (int i = 0; i < N; i++) if (fscanf(f, "%d %d", &DEP[i], &TIER[i]) != 2) return 1;
  for (int a = 2; a < argc; a++) {
    char k[64]; double v; if (sscanf(argv[a], "%63[^=]=%lf", k, &v) != 2) continue;
    if (!strcmp(k, "free_every_h")) FREE_EVERY_H = v; else if (!strcmp(k, "free_max")) FREE_MAX = v; else if (!strcmp(k, "guarantee")) GUARANTEE = v;
    else if (!strcmp(k, "players")) PLAYERS = v; else if (!strcmp(k, "maxdays")) MAXDAYS = v; else if (!strcmp(k, "targeted")) TARGETED = v;
    else if (!strcmp(k, "craftmul")) for (int t = 0; t < T; t++) CRAFT[t] *= v; else if (!strcmp(k, "recymul")) for (int t = 0; t < T; t++) RECY[t] *= v;
    else if (!strcmp(k, "mission_boosters")) MISSION_BOOSTERS = v; else if (!strcmp(k, "pack_price")) PACK_PRICE = v; else if (!strcmp(k, "seed")) rs = v;
  }
  if (!rs) rs = 88172645463325252ULL;
  for (int i = 0; i < N; i++) { int d = DEP[i], t = TIER[i]; npool[d][t]++; ngpool[t]++; nrpool[DREG[d]][t]++; deptot[d]++; regtot[DREG[d]]++; }
  for (int d = 0; d < ND; d++) for (int t = 0; t < T; t++) { pool[d][t] = malloc(sizeof(int) * (npool[d][t] + 1)); npool[d][t] = 0; }
  for (int t = 0; t < T; t++) { gpool[t] = malloc(sizeof(int) * ngpool[t]); ngpool[t] = 0; }
  for (int i = 0; i < N; i++) { int d = DEP[i], t = TIER[i]; pool[d][t][npool[d][t]++] = i; gpool[t][ngpool[t]++] = i; }
  const char *names[3] = {"occasionnel", "regulier", "assidu"};
  printf("{");
  for (int prof = 0; prof < 3; prof++) {
    double *R = malloc(sizeof(double) * PLAYERS * 9);
    for (int i = 0; i < PLAYERS; i++) run(prof, R + i * 9);
    printf("%s\"%s\":{", prof ? "," : "", names[prof]);
    const char *lab[9] = {"premier_departement", "premiere_region", "p10", "p25", "p50", "p75", "p90", "p100", "francs_par_jour"};
    for (int m = 0; m < 9; m++) {
      double v[PLAYERS]; for (int i = 0; i < PLAYERS; i++) v[i] = R[i * 9 + m];
      qsort(v, PLAYERS, sizeof(double), cmpd);
      printf("%s\"%s\":[%.0f,%.0f,%.0f]", m ? "," : "", lab[m], v[PLAYERS / 10], v[PLAYERS / 2], v[PLAYERS * 9 / 10]);
    }
    printf("}"); free(R);
  }
  printf("}\n");
  return 0;
}
