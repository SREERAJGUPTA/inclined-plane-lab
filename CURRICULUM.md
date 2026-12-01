# Curriculum and teaching notes

## Grade 9 CBSE Standard · 2026–27

**Work, Energy and Simple Machines.** The C‑2.6 learning outcomes include identifying the inclined plane and calculating mechanical advantage. The numbered mechanical advantage practical, experiment 11, uses a lever. Experiment 13 uses an inclined plane for motion graphs. This lab’s ramp MA investigation follows the textbook activity below. [CBSE, Class IX Science Standard (086), pp. 16–17 and 19–20](https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/ScienceSt_SecP1_2026-27.pdf)

**NCERT Exploration, Chapter 7, §7.6.2, Activity 7.3.** On printed p. 131, learners use a spring balance and toy vehicle with a smooth plank about 1.5 m long and an elevation about 0.5 m high. They first lift the cart slowly and steadily, then pull it steadily up a slope and repeat on a gentler slope. The lab keeps the same comparison and uses a 0.30 m virtual rise with a 60 N load and 0.60 m, 1.20 m and 1.80 m slope lengths. The ideal cart models free rolling at steady speed. [Official ePathshala chapter index](https://epathshala.ncert.gov.in/topicc.php?id=0906&ln=en&type=) · [Chapter 7 PDF mirror, printed p. 131](https://assets.canvasclasses.in/ncert-books/class9/science/ch07.pdf)

**Learning check.** Ask learners to compare the direct lift with two ramps at the same rise. Measure steady effort and distance along each path. Use `ideal MA = L/h` and `measured MA = P/Fmeasured`. Ask which measurements support the explanation that a lower force acts over a longer distance.

## Grade 10 ICSE transfer · Examination Year 2027

The CISCE Class X specification includes load, effort, MA, VR, work, efficiency and the relation among MA, VR and efficiency. The named machines are levers and pulley systems. The lab uses the ramp as a transfer problem for these general principles. [CISCE, Physics, Class X, p. 6, §1(v)](https://cisce.org/wp-content/uploads/2025/03/10.-Physics.pdf)

For a load of weight `P` rising by `h` under steady parallel effort `F` over path length `L`:

```text
MA = P/F
VR = L/h
Input work = F × L
Useful output work = P × h
η = (P × h)/(F × L) = (P/F)/(L/h) = MA/VR
Efficiency (%) = 100 × η
```

**Board-style transfer question.** A crate weighing 60 N is pulled steadily over 1.20 m along a ramp to a height 0.30 m above its starting position. The effort parallel to the ramp is 26.62 N. Calculate input work, useful output work, MA, VR and percentage efficiency. State where the difference between the work values goes.

| Quantity | Working | Result |
| --- | --- | --- |
| Input work | 26.62 N × 1.20 m | 31.94 J |
| Useful output work | 60 N × 0.30 m | 18.00 J |
| MA | 60 N ÷ 26.62 N | 2.25 |
| VR | 1.20 m ÷ 0.30 m | 4.00 |
| Efficiency | 100 × 18.00 J ÷ 31.944 J | 56.35% |
| Energy dissipated by sliding friction | 31.944 J − 18.00 J | 13.94 J |

## Advanced and faculty

Use the upper-slope direction as positive. For a fixed ramp and a parallel pull, `N = P cos θ` and the component of weight along the ramp is `−P sin θ`. A steady uphill slide needs `F = P sin θ + μₖN`; the friction force acts downslope. From rest, a pull must overcome the separate static limit to initiate an uphill slide.

For unforced release, a crate can remain at rest while `P sin θ ≤ μₛN`, with actual static friction `P sin θ` directed uphill after the retaining constraint is removed. Once it slides downhill, the kinetic friction is uphill and the signed acceleration is `−g(sin θ − μₖ cos θ)`. With `μₛ = 0.50` and `μₖ = 0.30`, the ideal threshold is about 26.57°. At 20° the crate stays at rest, and at 30° its downhill acceleration has magnitude about 2.36 m/s². Discuss the speed immediately before the modeled travel stop.

On a steady pull over distance `s`, gravitational work is `−P s sin θ` and kinetic-friction work is `−μₖNs`. Applied work equals useful gravitational gain plus dissipation. In a downhill release over distance `s`, the lost gravitational potential energy becomes kinetic energy plus dissipation before the stop. Use the signed force view to justify every term. [OpenStax, Physics, §9.3](https://openstax.org/books/physics/pages/9-3-simple-machines) · [OpenStax, College Physics 2e, §5.1](https://openstax.org/books/college-physics-2e/pages/5-1-friction)

## Instructor checkpoints

| Ideal route | Pull distance | True steady effort | Useful work |
| --- | ---: | ---: | ---: |
| Vertical lift | 0.30 m | 60.00 N | 18.00 J |
| Short ramp | 0.60 m | 30.00 N | 18.00 J |
| Medium ramp | 1.20 m | 15.00 N | 18.00 J |
| Long ramp | 1.80 m | 10.00 N | 18.00 J |

For the 1.20 m ramp with `μₖ = 0.20`, use `sin θ = 0.30/1.20 = 0.25`. The normal force is 58.09 N, the true effort is 26.62 N, and friction dissipates 13.94 J over the full path. The live spring-balance reading follows its own least count and zero offset.

The ideal 18 N limit requires `L ≥ 18 J ÷ 18 N = 1.00 m`. The board constraint leaves a feasible range of 1.00–1.30 m, with the 1.20 m preset inside it. With `μₖ = 0.30`, the true effort on the 1.20 m ramp is 32.43 N and even the 1.30 m ramp requires 31.36 N. For lengths 1.00–1.30 m, the downslope component is at least 13.85 N and kinetic friction at least 17.17 N. Shorter boards already exceed the force limit in the ideal model. The force constraint therefore fails throughout the allowable rough-surface range.

## Source access

The CBSE document and both OpenStax sections opened directly during verification. The official ePathshala index verified the NCERT title and chapter link. The direct chapter PDF timed out, so the activity was checked against the linked mirror of the printed chapter. The official CISCE PDF was available as indexed text during verification. Its direct fetch returned HTTP 403.
