<div align="center">

<img src="docs/images/hero-banner.jpg" alt="SISMAX — USTHB Labo Virtuel 3D Électronique" width="100%" />

# 🔌 USTHB Virtual Lab 3D — Électronique (TP ELN)

**Interactive 3D Electronics Virtual Lab for USTHB L2 Automatique & Électronique**  
*Practice all official TP1, TP2 & TP3 wiring exams safely in your browser — real DC/AC & diode/BJT physics, EV MCM1 & MCM3 boards, live CALTEK oscilloscope, zero blown fuses.*

[![Live Demo](https://img.shields.io/badge/Live_Demo-usthb--eln--virtual--lab.vercel.app-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://usthb-eln-virtual-lab.vercel.app)
[![Sister Lab: TP ELT](https://img.shields.io/badge/Sister_Lab-TP_Électrotechnique_3D-f59e0b?style=for-the-badge&logo=github&logoColor=white)](https://github.com/sismax01/usthb-elt-virtual-lab)
[![License: MIT](https://img.shields.io/badge/License-MIT-3b82f6?style=for-the-badge)](LICENSE)

![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-R3F_%2B_Drei-000000?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Engine Tests](https://img.shields.io/badge/Engine_Tests-11%2F11_Passing-22c55e)

</div>

---

## 🎯 The Problem It Solves

Every semester at **USTHB (Université des Sciences et de la Technologie Houari Boumediene)**, L2 Automatique students prepare for practical **TP Électronique (ELN)** wiring exams with limited physical lab hours:
- Real **Elettronica Veneta EV MCM1**, **EV MCM3**, and **Platine Transistor 2N2222A** boards have dozens of jumpers (`J1–J43`), 2 mm eyelets, and DIN power umbilical cables that static 2D PDFs don't train your hands for.
- One wrong jumper (like closing `J20` in a Graetz bridge or connecting oscilloscope `COM` to `24V~`) creates a dead short on the real bench.

**USTHB Virtual Lab 3D — TP ELN** brings the exact USTHB electronics bench to any PC or mobile browser — **100% free, zero installation, smooth 60 FPS WebGL**, powered by a real **Union-Find Safety Graph + DC/AC & Semiconductor Solver**.

---

## ✨ Key Features

- **11 Faithful 3D USTHB Lab Instruments:** Modeled directly from real USTHB Labo 1 hardware — **EV MCM1** (`J30–J43`, sockets `41–55`, band-coded `R15–R24`), **EV MCM3** (`J1–J31`, `D1–D7`, `Z1 6V2`, π-filter `C1–C5` + inductor `L`, `R2–R4`), **Platine Transistor NPN 2N2222A**, **Elettronica Veneta PS1-PSU** (with right-side DIN umbilical), **CALTEK CA8020 Dual-Trace X-Y Oscilloscope**, **Voltcraft PS-302A DC Supply**, **GW Instek GFG-8015G Function Generator**, **PHYWE Analog Multimeters**, **GANZ PDV Voltmeter**, **Jinling Micro-Ammeter**, and **PSY Decade Resistance Box**.
- **Interactive 3D Jumpers (`Pontets`) & Hover-to-Glow Checklist:** Click any jumper directly on the green PCB to open/close it, hover any checklist step to highlight the exact 3D terminals/jumpers, and use the built-in **R22 Resistor Color-Code Decoder**.
- **Topology-Agnostic Validation (`Vérifier`):** Zero hardcoded wire pairs — any electrically equivalent wiring passes, while real exam traps (Graetz `J20` / `COM ↔ 24V~` shorts, ammeter in parallel, `J41/J42/J43` traps, `MA25` range warnings, strict red/black polarity convention) highlight the exact offending 3D cable(s) in red with 1-click unplug.
- **Live CALTEK CA8020 CRT & Zoom HUD:** Observe half-wave, full-wave Graetz, RC-filtered ripples (`C1 10 µF` / `C3 100 µF` / `C5 470 µF`), Zener 6.2 V X-Y breakdown curves (`CH2 INV`), and BJT Common-Emitter amplification (`avec CE` vs `sans CE`).
- **60 FPS Laptop-Cool 3D Engine:** Demand-driven rendering (`frameloop="demand"`), native WebGL `<BadgeSprite>` labels (zero DOM reflows), lightweight `meshLambertMaterial` shading, zero `backdrop-blur`, and 2D A\* orthogonal cable routing around all instruments.

---

## 📚 Covered Curriculum (9 Official Montages · 16 Variants + Sandbox)

| TP | Code | Montage | Variants / Key Concepts |
| :-: | :--- | :--- | :--- |
| **TP 1** | `TP1 • M1` | **Loi d'Ohm — Mesure de R22 inconnue** | EV MCM1 (`J38`, `J40`), PHYWE mA, GANZ V, Color-Code Decoder (`1 kΩ ±5%`) |
| **TP 1** | `TP1 • M2` | **Théorème de Thévenin** | $U_{th} = 7.20\text{ V}$ à vide, $R_{th} = 2.8\text{ k}\Omega$, PSY Decade Box |
| **TP 1** | `TP1 • M3` | **Théorème de Norton** | $I_N = 2.57\text{ mA}$, equivalent current generator & load verification |
| **TP 1** | `TP1 • M4` | **Théorème de Superposition** | Dual sources ($E_1 = 8\text{ V}$, $E_2 = 4\text{ V} \Rightarrow I = I_1 + I_2 = 4.29\text{ mA}$) |
| **TP 2** | `TP2 • M1` | **Redressement Mono-Alternance & Filtrage** | `Sans filtre`, `C1 (10 µF)`, `C3 (100 µF)`, `C5 (470 µF)` on EV MCM3 |
| **TP 2** | `TP2 • M2` | **Pont de Graetz & Filtrage RC** | `Sans filtre`, `C1`, `C3`, `C5` · `J20` open & `COM ≠ 24V~` safety guard |
| **TP 2** | `TP2 • M3` | **Caractéristique Diode Zener 6V2 (Mode X-Y)** | GFG-8015G (`20 Vpp`) + CALTEK X-Y (`CH2 INV`) breakdown curve |
| **TP 3** | `TP3 • M1` | **Transistor NPN 2N2222A — Réseau Statique (EC)** | 4 live meters ($I_B, V_{BE}, I_C, V_{CE}$), Jinling µA + Voltcraft PS-302A |
| **TP 3** | `TP3 • M2` | **Amplificateur Émetteur Commun (AC)** | `Avec CE` vs `Sans CE` · live oscilloscope input/output phase & gain $|A_v|$ |

> **Sandbox Mode (`Mode Libre`):** Freely spawn, move, and wire all **11 3D USTHB ELN instruments** on the bench.

---

## 📸 Screenshots

| 1. TP1 Bench — Loi d'Ohm (EV MCM1 + PS1-PSU + PHYWE + GANZ) | 2. TP2 Bench — Redressement (EV MCM3 + PS1-PSU + CALTEK Scope) |
| :---: | :---: |
| <img src="docs/images/01-bench-tp1-ohm.jpg" alt="TP1 Bench EV MCM1" width="100%" /> | <img src="docs/images/02-bench-tp2-mcm3.jpg" alt="TP2 Bench EV MCM3" width="100%" /> |
| **3. EV MCM1 Green PCB Close-Up (Circuits II & III)** | **4. EV MCM3 Green PCB Close-Up (CCI Diodes & CCII Graetz/RC)** |
| <img src="docs/images/03-mcm1-board.jpg" alt="EV MCM1 Motherboard" width="100%" /> | <img src="docs/images/04-mcm3-board.jpg" alt="EV MCM3 Motherboard" width="100%" /> |

---

## 🚀 Quick Start (Local Development)

```bash
git clone https://github.com/sismax01/usthb-eln-virtual-lab.git
cd usthb-eln-virtual-lab
npm install
npm run dev
```

Run the automated circuit engine & safety verification suite (`11/11` tests):

```bash
npm run test:engine
```

Build for production:

```bash
npm run build
```

---

## 🤝 Sister Project

- **⚡ [USTHB Virtual Lab 3D — Électrotechnique (TP ELT)](https://github.com/sismax01/usthb-elt-virtual-lab)** — Live at [usthb-virtual-lab.vercel.app](https://usthb-virtual-lab.vercel.app)

---

## 👤 Author & License

Built by **Zouaoui Omar Yacine (SISMAX)** · [@sismax01](https://github.com/sismax01)  
Released under the [MIT License](LICENSE).
