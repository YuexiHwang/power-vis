import { useState, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine
} from "recharts";

export default function App() {
  const [switchAngle, setSwitchAngle] = useState(360);
  const [alphaP1, setAlphaP1] = useState(30);
  const [alphaP2, setAlphaP2] = useState(90);
  const [alphaN1, setAlphaN1] = useState(30);
  const [alphaN2, setAlphaN2] = useState(90);
  const [uDeg, setUDeg] = useState(0);
  const [showNatComm, setShowNatComm] = useState(true);

  const data = useMemo(() => {
    const points = [];
    const posMod = (n, m) => ((n % m) + m) % m;

    // Berechnet den Phasenindex (0=A, 1=B, 2=C) basierend auf dem natürlichen Zündwinkel
    const phaseP = (nat) => posMod(Math.round((nat - 30) / 120), 3);
    const phaseN = (nat) => posMod(Math.round((nat - 90) / 120) + 2, 3);

    // Initialisierung vor dem sichtbaren Bereich (Warmlaufen ab -180°)
    let kP_init = Math.floor((-180 - 30 - alphaP1) / 120);
    let lastFiredP_Nat = 30 + 120 * kP_init;
    let commP_timeLeft = 0;
    let commP_prevPhase = null;
    let currentPhaseP = phaseP(lastFiredP_Nat);

    let kN_init = Math.floor((-180 - 90 - alphaN1) / 120);
    let lastFiredN_Nat = 90 + 120 * kN_init;
    let commN_timeLeft = 0;
    let commN_prevPhase = null;
    let currentPhaseN = phaseN(lastFiredN_Nat);

    // State-Machine für die Zeitachse
    for (let wtDeg = -180; wtDeg <= 720; wtDeg++) {
      const isAfterSwitch = wtDeg >= switchAngle;
      const currentAlphaP = isAfterSwitch ? alphaP2 : alphaP1;
      const currentAlphaN = isAfterSwitch ? alphaN2 : alphaN1;

      // Prüfen, ob der nächste Thyristor im Plus-Zweig gezündet werden muss
      while (wtDeg >= lastFiredP_Nat + 120 + currentAlphaP) {
        lastFiredP_Nat += 120;
        commP_prevPhase = currentPhaseP;
        currentPhaseP = phaseP(lastFiredP_Nat);
        commP_timeLeft = uDeg;
      }

      // Prüfen, ob der nächste Thyristor im Minus-Zweig gezündet werden muss
      while (wtDeg >= lastFiredN_Nat + 120 + currentAlphaN) {
        lastFiredN_Nat += 120;
        commN_prevPhase = currentPhaseN;
        currentPhaseN = phaseN(lastFiredN_Nat);
        commN_timeLeft = uDeg;
      }

      // Nur Daten im sichtbaren Frame speichern
      if (wtDeg >= 0) {
        const wt = (wtDeg / 180) * Math.PI;
        const V = [
          Math.sin(wt),
          Math.sin(wt - (2 * Math.PI) / 3),
          Math.sin(wt + (2 * Math.PI) / 3)
        ];

        let uP = commP_timeLeft > 0 ? (V[commP_prevPhase] + V[currentPhaseP]) / 2 : V[currentPhaseP];
        let uN = commN_timeLeft > 0 ? (V[commN_prevPhase] + V[currentPhaseN]) / 2 : V[currentPhaseN];

        points.push({
          x: wtDeg,
          ua: V[0],
          ub: V[1],
          uc: V[2],
          uab: V[0] - V[1],
          uac: V[0] - V[2],
          ubc: V[1] - V[2],
          uba: V[1] - V[0],
          uca: V[2] - V[0],
          ucb: V[2] - V[1],
          ud: uP - uN,
          uP,
          uN
        });
      }

      // Timer verringern
      if (commP_timeLeft > 0) commP_timeLeft--;
      if (commN_timeLeft > 0) commN_timeLeft--;
    }

    return points;
  }, [switchAngle, alphaP1, alphaP2, alphaN1, alphaN2, uDeg]);

  const renderNatCommLines = () => {
    if (!showNatComm) return null;
    return [
      { val: 30, label: "T1" }, { val: 90, label: "T2" }, { val: 150, label: "T3" },
      { val: 210, label: "T4" }, { val: 270, label: "T5" }, { val: 330, label: "T6" },
      { val: 390, label: "T1" }, { val: 450, label: "T2" }, { val: 510, label: "T3" },
      { val: 570, label: "T4" }, { val: 630, label: "T5" }, { val: 690, label: "T6" }
    ].map((pt, i) => (
      <ReferenceLine
        key={`nat-${i}`}
        x={pt.val}
        stroke="#b8b8b8"
        strokeWidth={1}
        strokeDasharray="3 3"
        label={{
          position: pt.val % 120 === 30 ? 'insideTopLeft' : 'insideBottomLeft',
          value: pt.label,
          fill: pt.val % 120 === 30 ? "#ff7300" : "#387908",
          fontSize: 12,
          fontWeight: 'bold'
        }}
      />
    ));
  };

  return (
    <div style={{ padding: 20 }}>
      <h2 style={{ marginBottom: "5px" }}>B6C-Schaltung Transientensimulation</h2>
      <p style={{ color: "#666", marginBottom: "30px" }}>
        Simuliert das physikalische Einschwingverhalten (Transiente) des Thyristorstellers bei einer dynamischen Änderung der Zündwinkel. Der Umschlagpunkt definiert, ab wann der Regler die neuen Zündwinkel ($\alpha_2$) ansetzt.
      </p>

      <div style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", gap: "20px", marginBottom: "15px" }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontWeight: "bold" }}>Umschlagpunkt (Switch Angle) = {switchAngle}°</label>
            <input type="range" min="0" max="720" value={switchAngle} onChange={(e) => setSwitchAngle(Number(e.target.value))} style={{ width: "100%" }} />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ fontWeight: "bold" }}>Überlappungswinkel u = {uDeg}°</label>
            <input type="range" min="0" max="60" value={uDeg} onChange={(e) => setUDeg(Number(e.target.value))} style={{ width: "100%" }} />
          </div>
        </div>

        <div style={{ marginBottom: "15px" }}>
          <label style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={showNatComm}
              onChange={(e) => setShowNatComm(e.target.checked)}
              style={{ marginRight: "10px", transform: "scale(1.2)" }}
            />
            <span style={{ fontWeight: "bold", color: "#444" }}>Natürliche Kommutierungspunkte (α = 0°) als Netzlinien anzeigen</span>
          </label>
        </div>

        <div style={{ display: "flex", gap: "20px" }}>
          <div style={{ flex: 1, padding: "15px", backgroundColor: "#f0f4f8", borderRadius: "8px", border: "1px solid #d9e2ec" }}>
            <h4 style={{ marginTop: 0, color: "#102a43" }}>Phase 1 (0° bis {switchAngle}°)</h4>
            <label>α_P1 (Oben) = {alphaP1}°</label>
            <input type="range" min="0" max="180" value={alphaP1} onChange={(e) => setAlphaP1(Number(e.target.value))} style={{ width: "100%" }} />
            <br /><br />
            <label>α_N1 (Unten) = {alphaN1}°</label>
            <input type="range" min="0" max="180" value={alphaN1} onChange={(e) => setAlphaN1(Number(e.target.value))} style={{ width: "100%" }} />
          </div>
          <div style={{ flex: 1, padding: "15px", backgroundColor: "#fdf3f4", borderRadius: "8px", border: "1px solid #f9d8db" }}>
            <h4 style={{ marginTop: 0, color: "#620008" }}>Phase 2 (ab {switchAngle}°)</h4>
            <label>α_P2 (Oben) = {alphaP2}°</label>
            <input type="range" min="0" max="180" value={alphaP2} onChange={(e) => setAlphaP2(Number(e.target.value))} style={{ width: "100%" }} />
            <br /><br />
            <label>α_N2 (Unten) = {alphaN2}°</label>
            <input type="range" min="0" max="180" value={alphaN2} onChange={(e) => setAlphaN2(Number(e.target.value))} style={{ width: "100%" }} />
          </div>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
        {/* TOP CHART: Line-to-Line & Output */}
        <div style={{ backgroundColor: "#fff", padding: "15px", borderRadius: "8px", border: "1px solid #ddd" }}>
          <h3 style={{ textAlign: "center", margin: "0 0 10px 0", color: "#333" }}>Verkettete Spannungen (L-L) & Ausgangsspannung (u_d)</h3>
          <LineChart width={1000} height={350} data={data} syncId="powerPlot" margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="x" tickFormatter={(val) => `${val}°`} ticks={[0, 90, 180, 270, 360, 450, 540, 630, 720]} />
            <YAxis domain={[-2.5, 2.5]} />
            <Tooltip labelFormatter={(val) => `ωt = ${val}°`} />
            <Legend />

            <ReferenceLine x={switchAngle} stroke="black" strokeWidth={2} strokeDasharray="5 5" label={{ position: 'insideTopLeft', value: 'Umschlag' }} />

            <Line type="linear" dataKey="uab" stroke="#b0b0b0" strokeWidth={1.5} dot={false} strokeDasharray="5 5" name="Verk. Spannungen" />
            <Line type="linear" dataKey="ubc" stroke="#b0b0b0" strokeWidth={1.5} dot={false} strokeDasharray="5 5" legendType="none" />
            <Line type="linear" dataKey="uca" stroke="#b0b0b0" strokeWidth={1.5} dot={false} strokeDasharray="5 5" legendType="none" />
            <Line type="linear" dataKey="uac" stroke="#b0b0b0" strokeWidth={1.5} dot={false} strokeDasharray="5 5" legendType="none" />
            <Line type="linear" dataKey="uba" stroke="#b0b0b0" strokeWidth={1.5} dot={false} strokeDasharray="5 5" legendType="none" />
            <Line type="linear" dataKey="ucb" stroke="#b0b0b0" strokeWidth={1.5} dot={false} strokeDasharray="5 5" legendType="none" />

            <Line type="linear" dataKey="ud" stroke="red" strokeWidth={3} dot={false} name="u_d (Ausgangsspannung)" />

            {renderNatCommLines()}
          </LineChart>
        </div>

        {/* BOTTOM CHART: Phase Voltages & Potentials */}
        <div style={{ backgroundColor: "#fff", padding: "15px", borderRadius: "8px", border: "1px solid #ddd" }}>
          <h3 style={{ textAlign: "center", margin: "0 0 10px 0", color: "#333" }}>Phasenspannungen (Stern, P-N) & Brückenpotenziale (u_P, u_N)</h3>
          <LineChart width={1000} height={300} data={data} syncId="powerPlot" margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="x" tickFormatter={(val) => `${val}°`} ticks={[0, 90, 180, 270, 360, 450, 540, 630, 720]} />
            <YAxis domain={[-1.5, 1.5]} />
            <Tooltip labelFormatter={(val) => `ωt = ${val}°`} />
            <Legend />

            <ReferenceLine x={switchAngle} stroke="black" strokeWidth={2} strokeDasharray="5 5" label={{ position: 'insideTopLeft', value: 'Umschlag' }} />

            <Line type="linear" dataKey="ua" stroke="#8884d8" dot={false} strokeWidth={2} strokeDasharray="4 4" name="u_A" />
            <Line type="linear" dataKey="ub" stroke="#82ca9d" dot={false} strokeWidth={2} strokeDasharray="4 4" name="u_B" />
            <Line type="linear" dataKey="uc" stroke="#ffc658" dot={false} strokeWidth={2} strokeDasharray="4 4" name="u_C" />

            <Line type="linear" dataKey="uP" stroke="#ff7300" dot={false} strokeWidth={2} name="u_P (Positiv)" />
            <Line type="linear" dataKey="uN" stroke="#387908" dot={false} strokeWidth={2} name="u_N (Negativ)" />

            {renderNatCommLines()}
          </LineChart>
        </div>
      </div>
    </div>
  );
}
