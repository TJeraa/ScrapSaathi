"use client";

import { useState, type CSSProperties } from "react";
import { IconMicrophone, IconCheck, IconBook2, IconArrowRight, IconRotateClockwise } from "@tabler/icons-react";
import "./palettes.css";

const palettes = [
  { name: "Sage & Linen", description: "Warm paper, pale sage, and leaf-green controls.", canvas: "#faf9f3", panel: "#e5ece0", ink: "#38463c", muted: "#546255", action: "#48664e", line: "#cdd6c8" },
  { name: "Rain Blue", description: "Cool mist, slate lettering, and a denim-blue action.", canvas: "#f7f9fa", panel: "#e2ecf2", ink: "#394955", muted: "#516574", action: "#476782", line: "#cbd7df" },
  { name: "Clay & Cotton", description: "Soft ivory and muted terracotta, like a paper receipt.", canvas: "#fcf8f2", panel: "#f2e6da", ink: "#4e4239", muted: "#6b5c50", action: "#865b46", line: "#e1d3c5" },
];

function Preview({palette}:{palette:typeof palettes[number]}) {
  const [step,setStep]=useState(0);
  const vars=Object.fromEntries(["canvas","panel","ink","muted","action","line"].map(key=>["--preview-"+key,palette[key as keyof typeof palette]])) as CSSProperties;
  return <article className="palette-column" style={vars}>
    <header><h2>{palette.name}</h2><p>{palette.description}</p></header>
    <section className="yard-preview" aria-label={palette.name+" sample"}>
      <div className="preview-brand"><IconBook2 size={19}/> ScrapSaathi</div>
      <h3>Your yard</h3>
      <section className="preview-deal"><span>Sharma Traders</span><h4>Payment still due</h4><strong>{step===2?"₹1,88,000":"₹3,88,000"}</strong>
        <p>Iron scrap · 9,700 payable kg</p>
      </section>
      <section className="preview-conversation" aria-live="polite">
        <div className="preview-state" key={step}>
          <h4>{["Record a payment","Check the amount","Payment recorded"][step]}</h4>
          <p>{["Try a sample spoken update.","₹2,00,000 already paid to Sharma Traders.","₹1,88,000 is still due."][step]}</p>
        </div>
        <button className="preview-button" onClick={()=>setStep((step+1)%3)}>
          {step===0?<IconMicrophone/>:step===1?<IconCheck/>:<IconRotateClockwise/>}
          {["Try sample update","Confirm sample","Try again"][step]}
        </button>
      </section>
      <details className="preview-math"><summary>See the calculation <IconArrowRight size={16}/></summary>
        <p>Payable <b>₹3,88,000</b></p><p>Already paid <b>{step===2?"₹2,00,000":"₹0"}</b></p>
      </details>
    </section>
  </article>;
}
export default function Palettes(){
  return <main className="palette-board"><h1>A quieter yard</h1><p className="board-intro">Compare the same deal in three palettes. Try a sample to see how review and confirmation feel.</p>
    <div className="palette-grid">{palettes.map(p=><Preview key={p.name} palette={p}/>)}</div>
  </main>;
}
