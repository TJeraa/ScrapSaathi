"use client";
import React, { useEffect, useRef, useState } from "react";
import { Alert, Button, NavLink, SegmentedControl, TextInput, Textarea } from "@mantine/core";
import {IconHome,IconBook2,IconMicrophone,IconUsers,IconHelp,IconTruck,IconChevronRight,IconChevronLeft,IconCheck,IconX,IconVolume,IconEdit,IconSearch,IconWorld,IconAlertTriangle} from "@tabler/icons-react";
import {WeightTicket,ReceiptGauge} from "./YardInstruments";
import {label as localize} from "./labels";
import { deviceRecognizer, voiceCopy, type DeviceRecognizer } from "./deviceVoice";
type Lang = "en" | "hi" | "pa";
type Screen =
  "home" | "voice" | "records" | "detail" | "suppliers" | "supplier" | "help";
type Agreement = {
  id: string;
  supplier_id: string;
  supplier: string;
  material: string;
  agreed_g: number;
  rate_paise_per_kg: number;
  delivered_g: number;
  deduction_g: number;
  payable_g: number;
  paid_paise: number;
  expected_paise: number;
  delivered_paise: number;
  payable_paise: number;
  balance_paise: number;
  shortfall_g: number;
  final: boolean;
  status: string;
  source_transcript: string;
  created_at: string;
  events: {
    id: string;
    kind: string;
    data: string;
    source_transcript: string;
    created_at: string;
  }[];
};
type Draft = {
  reviewKey: string;
  id: string;
  intent: string;
  supplier_id: string | null;
  agreement_id: string | null;
  fields: Record<string, any>;
  transcript: string;
  question: string | null;
  choices: {
    label: string;
    supplier_id?: string;
    agreement_id?: string;
    fields?: Record<string, any>;
  }[];
  agreement?: Agreement;
  preview?: Agreement & { expected_paise: number };
  status: string;
  correction?: {
    target_event_id: string;
    field: string;
    old_value: number;
    new_value: number;
  };
};
type Data = {
  publicDemo?: boolean;
  privateYard?: boolean;
  suppliers: { id: string; name: string; city: string }[];
  agreements: Agreement[];
  openDrafts: Draft[];
  providers: { speech: boolean; model: boolean; localSpeech?: boolean };
};
const words = {
  en: {
    home: "Home",
    records: "Records",
    speak: "Speak",
    suppliers: "Suppliers",
    help: "Language & help",
    helpShort: "Help",
    yard: "Your yard",
    sample: "Sample mode · offline",
    live: "Live providers",
    ask: "Ask Saathi",
    try: "Speak an update",
    type: "Type an update",
    agreement: "Current agreement",
    view: "View record",
    attention: "Needs attention",
    expectedTruck: "Expected truck",
    latest: "Latest saved update",
    search: "Search supplier or material",
    all: "All",
    open: "Open",
    settled: "Settled",
    noRecords: "No records match. Try another search or filter.",
    balance: "Outstanding",
    agreed: "Agreed",
    received: "Received",
    shortfall: "Delivery shortfall",
    deduction: "Impurity deduction",
    payableWeight: "Payable weight",
    expectedValue: "Expected value",
    deliveredValue: "Delivered value",
    payable: "Payable",
    paid: "Paid",
    source: "Original words",
    history: "Saved timeline",
    partial: "Partial delivery",
    final: "Final delivery",
    draft: "Unsaved draft",
    heard: "What Saathi heard",
    review: "Review before saving",
    correct: "Correct values",
    update: "Update review",
    save: "Save confirmed record",
    cancel: "Cancel draft",
    noTransfer: "This records money already paid. No money will be sent.",
    question: "One thing to confirm",
    answer: "Balance from saved records",
    inspect: "Open calculation",
    start: "Start a purchase",
    listen: "Start microphone",
    stop: "Stop recording",
    processing: "Processing your words…",
    recording: "Listening… Tap to stop",
    ready: "Ready for an update",
    samplePlay: "Play suggested sample",
    samplePhrases: "Try a sample phrase",
    speakAnswer: "Read answer aloud",
    stopRead: "Stop readback",
    language: "Interface language",
    micHelp: "Microphone help",
    helpText:
      "Allow microphone access in your browser. If access is blocked, use typed input. For live speech, set both server keys in .env. Keep each clip under 30 seconds.",
    correction: "Correct saved event",
    noDraft: "Your next update will appear here for review.",
    retry: "Retry",
    unsaved: "An unsaved draft is waiting.",
    continue: "Continue draft",
    supBalance: "Supplier balance",
    noMoney: "No payable receipt yet",
    choose: "Choose",
    payment: "Payment",
    delivery: "Delivery",
    purchase: "Purchase",
    query: "Balance question",
    date: "Saved",
    askNext: "What should we record next?",
  },
  hi: {
    home: "होम",
    records: "रिकॉर्ड",
    speak: "बोलें",
    suppliers: "सप्लायर",
    help: "भाषा और मदद",
    helpShort: "मदद",
    yard: "आपका यार्ड",
    sample: "नमूना मोड · ऑफ़लाइन",
    live: "लाइव सेवा",
    ask: "साथी से पूछें",
    try: "अपडेट बोलें",
    type: "अपडेट लिखें",
    agreement: "मौजूदा सौदा",
    view: "रिकॉर्ड देखें",
    attention: "ध्यान देना है",
    expectedTruck: "आने वाली गाड़ी",
    latest: "आख़िरी दर्ज अपडेट",
    search: "सप्लायर या माल खोजें",
    all: "सभी",
    open: "खुले",
    settled: "निपटे",
    noRecords: "कोई रिकॉर्ड नहीं मिला। खोज बदलें।",
    balance: "बाकी रकम",
    agreed: "तय मात्रा",
    received: "प्राप्त",
    shortfall: "डिलीवरी में कमी",
    deduction: "मिलावट कटौती",
    payableWeight: "भुगतान योग्य वजन",
    expectedValue: "अनुमानित मूल्य",
    deliveredValue: "प्राप्त माल का मूल्य",
    payable: "देय रकम",
    paid: "दिया गया",
    source: "मूल बात",
    history: "दर्ज घटनाएँ",
    partial: "आंशिक डिलीवरी",
    final: "अंतिम डिलीवरी",
    draft: "बिना सहेजा मसौदा",
    heard: "साथी ने यह सुना",
    review: "सहेजने से पहले जाँचें",
    correct: "मान सुधारें",
    update: "मसौदा अपडेट करें",
    save: "पुष्टि करके सहेजें",
    cancel: "मसौदा रद्द करें",
    noTransfer: "यह पहले दिए गए पैसे का रिकॉर्ड है। कोई पैसा भेजा नहीं जाएगा।",
    question: "एक बात साफ़ करें",
    answer: "दर्ज रिकॉर्ड से बाकी रकम",
    inspect: "हिसाब खोलें",
    start: "खरीद शुरू करें",
    listen: "माइक्रोफ़ोन शुरू करें",
    stop: "रिकॉर्डिंग रोकें",
    processing: "आपकी बात समझ रहे हैं…",
    recording: "सुन रहे हैं… रोकने के लिए दबाएँ",
    ready: "अपडेट के लिए तैयार",
    samplePlay: "सुझाया नमूना चलाएँ",
    samplePhrases: "नमूना वाक्य आज़माएँ",
    speakAnswer: "जवाब सुनें",
    stopRead: "आवाज़ रोकें",
    language: "इंटरफ़ेस की भाषा",
    micHelp: "माइक्रोफ़ोन मदद",
    helpText:
      "ब्राउज़र में माइक्रोफ़ोन की अनुमति दें। अनुमति न मिले तो लिखें। लाइव आवाज़ के लिए .env में दोनों सर्वर कुंजियाँ रखें। रिकॉर्डिंग 30 सेकंड से कम रखें।",
    correction: "दर्ज घटना सुधारें",
    noDraft: "आपका अगला अपडेट यहाँ जाँच के लिए आएगा।",
    retry: "फिर कोशिश करें",
    unsaved: "एक मसौदा अभी सहेजा नहीं गया है।",
    continue: "मसौदा खोलें",
    supBalance: "सप्लायर का बकाया",
    noMoney: "अभी प्राप्त माल का मूल्य नहीं है",
    choose: "चुनें",
    payment: "भुगतान",
    delivery: "डिलीवरी",
    purchase: "खरीद",
    query: "बाकी रकम का सवाल",
    date: "दर्ज",
    askNext: "अब क्या दर्ज करें?",
  },
  pa: {
    home: "ਮੁੱਖ",
    records: "ਰਿਕਾਰਡ",
    speak: "ਬੋਲੋ",
    suppliers: "ਸਪਲਾਇਰ",
    help: "ਭਾਸ਼ਾ ਤੇ ਮਦਦ",
    helpShort: "ਮਦਦ",
    yard: "ਤੁਹਾਡਾ ਯਾਰਡ",
    sample: "ਨਮੂਨਾ ਮੋਡ · ਆਫ਼ਲਾਈਨ",
    live: "ਲਾਈਵ ਸੇਵਾ",
    ask: "ਸਾਥੀ ਨੂੰ ਪੁੱਛੋ",
    try: "ਅਪਡੇਟ ਬੋਲੋ",
    type: "ਅਪਡੇਟ ਲਿਖੋ",
    agreement: "ਮੌਜੂਦਾ ਸੌਦਾ",
    view: "ਰਿਕਾਰਡ ਵੇਖੋ",
    attention: "ਧਿਆਨ ਦੇਣਾ ਹੈ",
    expectedTruck: "ਆਉਣ ਵਾਲੀ ਗੱਡੀ",
    latest: "ਆਖ਼ਰੀ ਸੰਭਾਲਿਆ ਅਪਡੇਟ",
    search: "ਸਪਲਾਇਰ ਜਾਂ ਮਾਲ ਲੱਭੋ",
    all: "ਸਾਰੇ",
    open: "ਖੁੱਲ੍ਹੇ",
    settled: "ਨਿਪਟੇ",
    noRecords: "ਕੋਈ ਰਿਕਾਰਡ ਨਹੀਂ ਮਿਲਿਆ। ਖੋਜ ਬਦਲੋ।",
    balance: "ਬਾਕੀ ਰਕਮ",
    agreed: "ਤੈਅ ਮਾਤਰਾ",
    received: "ਪ੍ਰਾਪਤ",
    shortfall: "ਡਿਲਿਵਰੀ ਦੀ ਘਾਟ",
    deduction: "ਮਿਲਾਵਟ ਕਟੌਤੀ",
    payableWeight: "ਭੁਗਤਾਨ ਯੋਗ ਵਜ਼ਨ",
    expectedValue: "ਅਨੁਮਾਨਿਤ ਮੁੱਲ",
    deliveredValue: "ਆਏ ਮਾਲ ਦਾ ਮੁੱਲ",
    payable: "ਦੇਣਯੋਗ",
    paid: "ਦਿੱਤੇ",
    source: "ਅਸਲ ਬੋਲ",
    history: "ਸੰਭਾਲੀਆਂ ਘਟਨਾਵਾਂ",
    partial: "ਅਧੂਰੀ ਡਿਲਿਵਰੀ",
    final: "ਆਖ਼ਰੀ ਡਿਲਿਵਰੀ",
    draft: "ਨਾ ਸੰਭਾਲਿਆ ਖਰੜਾ",
    heard: "ਸਾਥੀ ਨੇ ਇਹ ਸੁਣਿਆ",
    review: "ਸੰਭਾਲਣ ਤੋਂ ਪਹਿਲਾਂ ਜਾਂਚੋ",
    correct: "ਅੰਕ ਠੀਕ ਕਰੋ",
    update: "ਖਰੜਾ ਬਦਲੋ",
    save: "ਪੁਸ਼ਟੀ ਕਰਕੇ ਸੰਭਾਲੋ",
    cancel: "ਖਰੜਾ ਰੱਦ ਕਰੋ",
    noTransfer: "ਇਹ ਪਹਿਲਾਂ ਦਿੱਤੇ ਪੈਸਿਆਂ ਦਾ ਰਿਕਾਰਡ ਹੈ। ਕੋਈ ਪੈਸਾ ਭੇਜਿਆ ਨਹੀਂ ਜਾਵੇਗਾ।",
    question: "ਇੱਕ ਗੱਲ ਪੱਕੀ ਕਰੋ",
    answer: "ਸੰਭਾਲੇ ਰਿਕਾਰਡਾਂ ਤੋਂ ਬਕਾਇਆ",
    inspect: "ਹਿਸਾਬ ਖੋਲ੍ਹੋ",
    start: "ਖਰੀਦ ਸ਼ੁਰੂ ਕਰੋ",
    listen: "ਮਾਈਕ ਚਾਲੂ ਕਰੋ",
    stop: "ਰਿਕਾਰਡਿੰਗ ਰੋਕੋ",
    processing: "ਤੁਹਾਡੀ ਗੱਲ ਸਮਝ ਰਹੇ ਹਾਂ…",
    recording: "ਸੁਣ ਰਹੇ ਹਾਂ… ਰੋਕਣ ਲਈ ਦਬਾਓ",
    ready: "ਅਪਡੇਟ ਲਈ ਤਿਆਰ",
    samplePlay: "ਸੁਝਾਇਆ ਨਮੂਨਾ ਚਲਾਓ",
    samplePhrases: "ਨਮੂਨੇ ਅਜ਼ਮਾਓ",
    speakAnswer: "ਜਵਾਬ ਸੁਣੋ",
    stopRead: "ਆਵਾਜ਼ ਰੋਕੋ",
    language: "ਇੰਟਰਫੇਸ ਦੀ ਭਾਸ਼ਾ",
    micHelp: "ਮਾਈਕ ਮਦਦ",
    helpText:
      "ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਮਾਈਕ ਦੀ ਇਜਾਜ਼ਤ ਦਿਓ। ਇਜਾਜ਼ਤ ਨਾ ਮਿਲੇ ਤਾਂ ਲਿਖੋ। ਲਾਈਵ ਆਵਾਜ਼ ਲਈ .env ਵਿੱਚ ਦੋਵੇਂ ਸਰਵਰ ਕੁੰਜੀਆਂ ਪਾਓ। ਰਿਕਾਰਡਿੰਗ 30 ਸਕਿੰਟ ਤੋਂ ਘੱਟ ਰੱਖੋ।",
    correction: "ਸੰਭਾਲੀ ਘਟਨਾ ਠੀਕ ਕਰੋ",
    noDraft: "ਅਗਲਾ ਅਪਡੇਟ ਇੱਥੇ ਜਾਂਚ ਲਈ ਆਵੇਗਾ।",
    retry: "ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼",
    unsaved: "ਇੱਕ ਖਰੜਾ ਹਾਲੇ ਸੰਭਾਲਿਆ ਨਹੀਂ।",
    continue: "ਖਰੜਾ ਖੋਲ੍ਹੋ",
    supBalance: "ਸਪਲਾਇਰ ਦਾ ਬਕਾਇਆ",
    noMoney: "ਹਾਲੇ ਕੋਈ ਦੇਣਯੋਗ ਮਾਲ ਨਹੀਂ",
    choose: "ਚੁਣੋ",
    payment: "ਭੁਗਤਾਨ",
    delivery: "ਡਿਲਿਵਰੀ",
    purchase: "ਖਰੀਦ",
    query: "ਬਕਾਏ ਦਾ ਸਵਾਲ",
    date: "ਸੰਭਾਲਿਆ",
    askNext: "ਹੁਣ ਕੀ ਦਰਜ ਕਰੀਏ?",
  },
} as const;
const phrases = [
  "Sharma ji se 10 tonne loha khareeda hai, 40 rupaye kilo ke hisaab se.",
  "Sharma ji ki gaadi aa gayi, net weight 9,800 kilo hai.",
  "Isme 100 kilo impurity ki katauti laga do.",
  "Sharma ji ko 2 lakh de diye.",
  "Sharma ji ka kitna paisa baaki hai?",
];
const money = (p: number) =>
  "₹" + (p / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const kg = (g: number) =>
  (g / 1000).toLocaleString("en-IN", { maximumFractionDigits: 3 }) + " kg";
const icons:Record<string,typeof IconHome>={home:IconHome,records:IconBook2,mic:IconMicrophone,users:IconUsers,help:IconHelp,truck:IconTruck,chevron:IconChevronRight,back:IconChevronLeft,check:IconCheck,close:IconX,volume:IconVolume,edit:IconEdit};
function Icon({name,size=21}:{name:string;size?:number}){const Glyph=icons[name] || IconHelp; return <Glyph size={size} stroke={1.7} aria-hidden="true"/>;}
async function call(path: string, method = "GET", body?: any) {
  const response = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || "Request failed."), {status:response.status});
  return data;
}
export default function Yard() {
  const [data, setData] = useState<Data | null>(null),
    [screen, setScreen] = useState<Screen>("home"),
    [activeId, setActiveId] = useState<string | null>(null),
    [lang, setLang] = useState<Lang>("en"),
    [mode, setMode] = useState<"sample" | "device" | "live">("device"),
    [draft, setDraft] = useState<Draft | null>(null),
    [answer, setAnswer] = useState<any>(null),
    [text, setText] = useState(""),
    [edit, setEdit] = useState<Record<string, any> | null>(null),
    [status, setStatus] = useState("ready"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [speaking, setSpeaking] = useState(false);
  const [activeSupplierId, setActiveSupplierId] = useState<string | null>(null);
  const correctionTarget = useRef<string | null>(null);
  const deviceMic = useRef<DeviceRecognizer | null>(null);
  const captureGeneration = useRef(0);
  const capturePending = useRef(false);
  const recorder = useRef<MediaRecorder | null>(null),
    chunks = useRef<Blob[]>([]),
    stream = useRef<MediaStream | null>(null),
    timeout = useRef<number | undefined>(undefined);
  const t = words[lang];
  const voice = voiceCopy[lang];
  const localSpeech = mode === "device" && !!data?.providers.localSpeech && lang !== "pa";
  const localName = {en:"Local voice",hi:"स्थानीय आवाज़",pa:"ਸਥਾਨਕ ਆਵਾਜ਼"}[lang];
  const modeName = mode === "sample" ? t.sample : mode === "device" ? localSpeech ? localName : voice.device : t.live;
  const releaseCapture = () => {
    captureGeneration.current++;
    capturePending.current = false;
    clearTimeout(timeout.current);
    if (deviceMic.current) {
      deviceMic.current.onend = deviceMic.current.onresult = deviceMic.current.onerror = null;
      deviceMic.current.abort();
      deviceMic.current = null;
    }
    if (recorder.current?.state === "recording") {
      recorder.current.onstop = null;
      recorder.current.stop();
    }
    stream.current?.getTracks().forEach(track => track.stop());
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const refresh = async () => {
    const x = await call("/api/state");
    setData(x);
    return x as Data;
  };
  useEffect(() => {
    const savedLang=localStorage.getItem("ss-lang"); if(savedLang==="hi" || savedLang==="pa")setLang(savedLang);
    refresh().then(yard => {
      const savedMode = localStorage.getItem("ss-mode");
      if ((savedMode === "live" && !yard.publicDemo) || (savedMode === "sample" && !yard.privateYard)) setMode(savedMode);
    }).catch((e) => setError(e.message));
    return () => {
      window.speechSynthesis?.cancel();
      releaseCapture();
    };
  }, []);
  const selected =
    data?.agreements.find((a) => a.id === activeId) ||
    data?.agreements.find((a) => a.supplier_id === "sharma") ||
    data?.agreements[0];
  const contextId = activeId || selected?.id;
  const haptic = (ms: number) => {
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      navigator.vibrate?.(ms);
  };
  const nextQuestion =
    selected
      ? selected.delivered_g === 0
        ? {
            en: `Has the truck from ${selected.supplier} arrived?`,
            hi: `क्या ${selected.supplier} की गाड़ी आ गई?`,
            pa: `ਕੀ ${selected.supplier} ਦੀ ਗੱਡੀ ਆ ਗਈ?`,
          }[lang]
        : !selected.final
          ? {
              en: "Has another load arrived?",
              hi: "क्या और माल आया है?",
              pa: "ਕੀ ਹੋਰ ਮਾਲ ਆਇਆ ਹੈ?",
            }[lang]
          : selected.deduction_g === 0
            ? {
                en: "Any impurity deduction?",
                hi: "क्या मिलावट की कटौती है?",
                pa: "ਕੀ ਮਿਲਾਵਟ ਦੀ ਕਟੌਤੀ ਹੈ?",
              }[lang]
            : selected.paid_paise === 0
              ? {
                  en: "How much have you already paid?",
                  hi: "आपने कितना भुगतान किया है?",
                  pa: "ਤੁਸੀਂ ਕਿੰਨੇ ਪੈਸੇ ਦਿੱਤੇ ਹਨ?",
                }[lang]
              : {
                  en: `What is left to pay ${selected.supplier}?`,
                  hi: `${selected.supplier} का कितना बाकी है?`,
                  pa: `${selected.supplier} ਦਾ ਕਿੰਨਾ ਬਾਕੀ ਹੈ?`,
                }[lang]
      : t.start;
  const next =
    selected
      ? selected.delivered_g === 0
        ? phrases[1].replace("Sharma ji",selected.supplier)
        : !selected.final
          ? phrases[1].replace("Sharma ji",selected.supplier)
          : selected.deduction_g === 0
            ? phrases[2]
            : selected.paid_paise === 0
              ? phrases[3].replace("Sharma ji",selected.supplier)
              : phrases[4].replace("Sharma ji",selected.supplier)
      : phrases[0];
  const submit = async (phrase = text) => {
    if (!phrase.trim()) return;
    const command = phrase.trim().toLowerCase().replace(/[.!?।]+$/u, "").trim();
    if (draft && !edit && !draft.question && ["confirm save","save this record","सेव करो","सेव करें","ਸੇਵ ਕਰੋ","save karo"].includes(command)) return save();
    if (draft && ["cancel draft","ड्राफ्ट रद्द करो","ਡਰਾਫਟ ਰੱਦ ਕਰੋ"].includes(command)) return cancel();
    setBusy(true);
    setStatus("processing");
    setError("");
    setScreen("voice");
    try {
      const r = await call(draft ? `/api/drafts/${draft.id}/reply` : "/api/interpret", "POST", {
        transcript: phrase,
        mode,
        contextId,
        targetEventId: correctionTarget.current,
      });
      correctionTarget.current = null;
      setText(r.kind==="draft" ? "" : phrase);
      if (r.kind === "draft") {
        setDraft(r.draft);
        setEdit(null);
        setAnswer(null);
        setStatus(r.draft.question ? "clarify" : "review");
        haptic(20);
      } else {
        setDraft(null);
        setAnswer(r);
        setStatus("answer");
        haptic(12);
      }
    } catch (e: any) {
      setStatus("ready");
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const patchDraft = async (patch: any) => {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const r = await call(`/api/drafts/${draft.id}`, "PATCH", patch);
      setDraft(r.draft);
      setEdit(null);
      setStatus(r.draft.question ? "clarify" : "review");
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError("");
    try {
      const r = await call(`/api/drafts/${draft.id}/save`, "POST", {reviewKey:draft.reviewKey});
      setData(current => ({...r.state, privateYard:current?.privateYard, publicDemo:current?.publicDemo}));
      setActiveId(r.agreement_id || draft.agreement_id);
      setDraft(null);
      setEdit(null);
      setText("");
      setStatus("saved");
      haptic(38);
    } catch (e: any) {
      if (e.status === 409) {
        try { const r = await call(`/api/drafts/${draft.id}`); setDraft(r.draft); }
        catch { setError("Could not refresh the draft. Reopen the yard to check the figures."); return; }
      }
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (draft) {
      try { await call(`/api/drafts/${draft.id}/cancel`, "POST", {}); }
      catch { setError("Could not cancel. Your unsaved draft is still available."); return; }
    }
    setDraft(null);
    setEdit(null);
    setAnswer(null);
    setText("");
    setStatus("ready");
    refresh().catch(() => {});
  };
  const record = async () => {
    window.speechSynthesis?.cancel(); setSpeaking(false);
    if (deviceMic.current) { deviceMic.current.stop(); return; }
    if (capturePending.current) return;
    const generation = captureGeneration.current;
    if (mode === "device" && !localSpeech) {
      setError("");
      const mic = deviceRecognizer();
      if (!mic) {
        setError(voice.fallback);
        document.getElementById("words")?.focus();
        return;
      }
      deviceMic.current = mic;
      mic.lang = {en:"en-IN",hi:"hi-IN",pa:"pa-IN"}[lang];
      mic.continuous = false;
      mic.interimResults = false;
      let words = "";
      mic.onresult = event => { words = Array.from(event.results, result => result[0].transcript).join(" ").trim(); };
      mic.onerror = event => { words = ""; setError(event.error === "not-allowed" ? voice.denied : voice.failure); };
      mic.onend = () => {
        clearTimeout(timeout.current); deviceMic.current = null;
        if (!words) { setStatus("ready"); setError(current => current || voice.failure); return; }
        setText(words); setStatus("ready"); void submit(words);
      };
      try {
        mic.start(); setStatus("listening");
        timeout.current = window.setTimeout(() => deviceMic.current?.stop(), 29000);
      } catch { releaseCapture(); setStatus("ready"); setError(voice.fallback); }
      return;
    }
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
      setStatus("processing");
      return;
    }
    if (mode === "sample") {
      submit(next);
      return;
    }
    if (!localSpeech && !data?.providers.speech) {
      setError(
        "Live microphone needs SARVAM_API_KEY in .env. Use typed input or Sample mode.",
      );
      return;
    }
    try {
      capturePending.current = true;
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (generation !== captureGeneration.current) { s.getTracks().forEach(track => track.stop()); return; }
      capturePending.current = false;
      stream.current = s;
      chunks.current = [];
      const supported = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ].find((x) => MediaRecorder.isTypeSupported(x));
      const r = new MediaRecorder(
        s,
        supported ? { mimeType: supported } : undefined,
      );
      recorder.current = r;
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      r.onstop = async () => {
        clearTimeout(timeout.current);
        s.getTracks().forEach((x) => x.stop());
        const blob = new Blob(chunks.current, {
          type: r.mimeType || "audio/webm",
        });
        if (blob.size < 100) {
          setError("No audio was captured. Try again or type the update.");
          setStatus("ready");
          return;
        }
        setBusy(true);
        try {
          const response = await fetch(localSpeech ? "/api/device-transcribe" : "/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": blob.type, "X-Yard-Language": lang },
            body: blob,
          });
          const result = await response.json();
          if (generation !== captureGeneration.current) return;
          if (!response.ok) throw new Error(result.error);
          setText(result.transcript);
          await submit(result.transcript);
        } catch (e: any) {
          setError(e.message || "Speech could not be transcribed.");
          setStatus("ready");
        } finally {
          setBusy(false);
        }
      };
      r.start();
      setStatus("listening");
      haptic(16);
      timeout.current = window.setTimeout(
        () => r.state === "recording" && r.stop(),
        29000,
      );
    } catch (e: any) {
      if (generation !== captureGeneration.current) return;
      releaseCapture();
      setError(
        e.name === "NotAllowedError"
          ? "Microphone access was denied. Allow it in browser settings or type the update."
          : "Microphone is unavailable. Type the update instead.",
      );
      setStatus("ready");
    }
  };
  const readback = () => {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      setError({en:"This browser has no read-aloud voice.",hi:"इस ब्राउज़र में पढ़कर सुनाने की सुविधा उपलब्ध नहीं है।",pa:"ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਪੜ੍ਹ ਕੇ ਸੁਣਾਉਣ ਦੀ ਸਹੂਲਤ ਉਪਲਬਧ ਨਹੀਂ ਹੈ।"}[lang]);
      return;
    }
    if (speaking) {
      speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const words = draft
      ? [t.draft, document.querySelector(".draft-fields")?.textContent && Array.from(document.querySelectorAll(".draft-fields > div, .review-card .impact > div"), row => Array.from(row.children, child => child.textContent).join(" ")).join(". "), draft.question ? localize(draft.question,lang) : voice.confirm].filter(Boolean).join(". ")
      : answer ? `${answer.supplier?.name || ""}. ${t.balance} ${money(answer.balance_paise)}.` : "";
    if (!words) return;
    const u = new SpeechSynthesisUtterance(words);
    u.lang = lang === "hi" ? "hi-IN" : lang === "pa" ? "pa-IN" : "en-IN";
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    speechSynthesis.speak(u);
    setSpeaking(true);
  };
  useEffect(() => {
    if (screen === "voice" && (draft || answer || status === "saved") && matchMedia("(max-width:760px)").matches)
      document.getElementById("voice-review")?.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  }, [screen, draft, answer, status === "saved"]);
  const go = (s: Screen, id?: string) => {
    if (s !== "voice") {
      releaseCapture();
      if (status === "listening") setStatus("ready");
    }
    window.speechSynthesis?.cancel(); setSpeaking(false);
    setScreen(s);
    setError("");
    if (id) {
      setActiveId(id);
      if (s === "supplier") {
        const a = data?.agreements.find((item) => item.id === id);
        if (a) setActiveSupplierId(a.supplier_id);
      }
    }
    window.scrollTo(0, 0);
  };
  const fieldSpec =
    draft?.intent === "purchase"
      ? [
          ["supplier", "Supplier", "text", 1],
          ["material", "Material", "text", 1],
          ["quantity_g", t.agreed + " (kg)", "number", 1000],
          ["rate_paise_per_kg", "Rate (₹/kg)", "number", 100],
        ]
      : draft?.intent === "delivery"
        ? [["weight_g", "Net weight (kg)", "number", 1000]]
        : draft?.intent === "deduction"
          ? [["deduction_g", t.deduction + " (kg)", "number", 1000]]
          : draft?.intent === "payment"
            ? [["amount_paise", t.payment + " (₹)", "number", 100]]
            : draft?.intent === "correction"
              ? [
                  ["field", "Field", "text", 1],
                  [
                    "value",
                    draft.fields.field === "amount_paise"
                      ? "New payment (₹)"
                      : draft.fields.field === "rate_paise_per_kg"
                        ? "New rate (₹/kg)"
                        : "New weight (kg)",
                    "number",
                    ["amount_paise", "rate_paise_per_kg"].includes(
                      draft.fields.field,
                    )
                      ? 100
                      : 1000,
                  ],
                ]
              : [];
  const fieldLabel = (field: string) =>
    (
      ({
        weight_g: t.received,
        deduction_g: t.deduction,
        amount_paise: t.payment,
        agreed_g: t.agreed,
        rate_paise_per_kg: "Rate",
      }) as Record<string, string>
    )[field] || field;
  const statusLabel = (value: string) =>
    (
      ({
        hi: {
          "Awaiting delivery": "डिलीवरी बाकी",
          "Partially delivered": "आंशिक डिलीवरी",
          "Awaiting settlement": "भुगतान बाकी",
          Settled: "निपटा हुआ",
        },
        pa: {
          "Awaiting delivery": "ਡਿਲਿਵਰੀ ਬਾਕੀ",
          "Partially delivered": "ਅਧੂਰੀ ਡਿਲਿਵਰੀ",
          "Awaiting settlement": "ਭੁਗਤਾਨ ਬਾਕੀ",
          Settled: "ਨਿਪਟਿਆ ਹੋਇਆ",
        },
      }) as any
    )[lang]?.[value] || value;
  const eventName = (kind: string) =>
    ({
      delivery: t.delivery,
      deduction: t.deduction,
      payment: t.payment,
      correction: t.correction,
    })[kind] || t.purchase;
  const detail = selected;
  return (
    <div className="shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => go("home")}>
          <span className="brandmark">
            <Icon name="mic" />
          </span>
          <span>
            Scrap<span>Saathi</span>
          </span>
        </button>
        <nav>
          {(
            [
              ["home", t.home, "home"],
              ["records", t.records, "records"],
              ["voice", t.speak, "mic"],
              ["suppliers", t.suppliers, "users"],
            ] as const
          ).map(([s, label, ico]) => (
            <NavLink component="button" key={s} active={screen===s || (screen==="detail" && s==="records") || (screen==="supplier" && s==="suppliers")} leftSection={<Icon name={ico}/>} label={label} onClick={()=>go(s)}/>
          ))}
        </nav>
        <button className="side-help" onClick={() => go("help")}>
          <Icon name="help" />
          {t.help}
        </button>
      </aside>
      <main>
        <header className="topbar">
          <div className="mobile-brand">
            Scrap<span>Saathi</span>
          </div>
          <span className="crumb">
            {screen === "home"
              ? t.home
              : screen === "voice"
                ? t.speak
                : screen === "records" || screen === "detail"
                  ? t.records
                  : screen === "suppliers" || screen === "supplier"
                    ? t.suppliers
                    : t.help}
          </span>
          <button className="lang-link" onClick={() => go("help")}>
            <IconWorld size={17}/> {lang === "en" ? "English" : lang === "hi" ? "हिन्दी" : "ਪੰਜਾਬੀ"}{" "}
            <Icon name="chevron" size={16} />
          </button>
        </header>
        <div className="content">
          {data?.publicDemo && <p className="demo-notice">{{en:"Practice yard · Use fictional details. Your entries clear after 30 minutes of inactivity.",hi:"अभ्यास यार्ड · काल्पनिक विवरण इस्तेमाल करें। 30 मिनट तक कोई काम न करने पर आपकी प्रविष्टियाँ मिट जाएँगी।",pa:"ਅਭਿਆਸ ਯਾਰਡ · ਕਾਲਪਨਿਕ ਵੇਰਵੇ ਵਰਤੋ। 30 ਮਿੰਟ ਤੱਕ ਕੋਈ ਕੰਮ ਨਾ ਹੋਣ ’ਤੇ ਤੁਹਾਡੀਆਂ ਐਂਟਰੀਆਂ ਮਿਟ ਜਾਣਗੀਆਂ।"}[lang]}</p>}
          {error && (
            <Alert color="red" icon={<IconAlertTriangle size={18}/>} withCloseButton onClose={()=>setError("")}>
              {error}
              </Alert>
          )}
          {screen === "home" && (
            <div className="yard">
              <div className="heading">
                <h1>{t.yard}</h1>
                <span className="mode-badge">
                  {modeName}
                </span>
              </div>
              {data?.openDrafts.length && !draft ? (
                <button
                  className="unsaved"
                  onClick={() => {
                    call(`/api/drafts/${data.openDrafts[0].id}`)
                      .then((r) => {
                        setDraft(r.draft);
                        go("voice");
                      })
                      .catch((e) => setError(e.message));
                  }}
                >
                  {t.unsaved} <b>{t.continue} →</b>
                </button>
              ) : null}
              <div className="yard-grid">
                  <section className="ask-card">{selected && <WeightTicket supplier={selected.supplier} label={selected.delivered_g ? t.received : t.agreed} quantity={kg(selected.delivered_g || selected.agreed_g)} />}
                    <div className="saathi">
                      <span className="wave">
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                      {t.ask}
                    </div>
                    <h2>{nextQuestion}</h2>
                    
                    <button
                      className="voice-command"
                      onClick={() => {
                        go("voice");
                        setText(mode === "sample" ? next : "");
                      }}
                    >
                      <span className="mic-disc">
                        <Icon name="mic" size={27} />
                      </span>
                      <span>
                        <b>{t.try}</b>

                      </span>
                      <span className="command-wave">
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                    </button>
                    {!draft && <button className="text-button" onClick={()=>{setText(mode === "sample" ? phrases[0] : "");go("voice");setAnswer(null);setStatus("ready");}}>{t.start}</button>}
                  </section>
                  <section className="deal-sheet">
                    <div className="deal-title">
                      <div>
                        <small>{t.agreement}</small>
                        <h2>{selected?.supplier || "—"}</h2>
                      </div>
                      {selected && (
                        <button onClick={() => go("detail", selected.id)}>
                          {t.view} →
                        </button>
                      )}
                    </div>
                    {selected ? (
                      <>
                        <p>
                          {selected.material} · {kg(selected.agreed_g)} ·{" "}
                          {money(selected.rate_paise_per_kg)}/kg
                        </p>
                        <div className="deal-money">
  <span>{selected.delivered_g ? t.balance : t.expectedValue}</span>
  <strong>{money(selected.delivered_g ? selected.balance_paise : selected.expected_paise)}</strong>
</div>
<div className="deal-breakdown">
  <div><span>{t.payable}</span><b>{money(selected.payable_paise)}</b></div>
  <div><span>{t.paid}</span><b>{money(selected.paid_paise)}</b></div>
</div>
<ReceiptGauge received={selected.delivered_g} agreed={selected.agreed_g} label={t.received+" · "+kg(selected.delivered_g)}/></>
                    ) : (
                      <p>{voice.empty}</p>
                    )}
                  </section><aside className="worklist">
                  <h2>{t.attention}</h2>
                  {data?.agreements
                    .filter((a) => a.shortfall_g > 0 && a.delivered_g > 0)
                    .slice(0, 2)
                    .map((a) => (
                      <button
                        className="work-item"
                        key={a.id}
                        onClick={() => go("detail", a.id)}
                      >
                        <Icon name="truck" />
                        <span>
                          <b>{a.supplier}</b>
                          <small>
                            {kg(a.shortfall_g)} {t.shortfall.toLowerCase()}
                          </small>
                        </span>
                        <Icon name="chevron" size={17} />
                      </button>
                    ))}
                  <h2>{t.expectedTruck}</h2>
                  {data?.agreements
                    .filter((a) => a.delivered_g === 0)
                    .slice(0, 1)
                    .map((a) => (
                      <button
                        className="work-item"
                        key={a.id}
                        onClick={() => go("detail", a.id)}
                      >
                        <Icon name="truck" />
                        <span>
                          <b>{a.supplier}</b>
                          <small>
                            {kg(a.agreed_g)} · {a.material}
                          </small>
                        </span>
                        <Icon name="chevron" size={17} />
                      </button>
                    ))}
                  <h2>{t.latest}</h2>
                  {data?.agreements
                    .flatMap((a) => [...a.events,{id:a.id,kind:"purchase",created_at:a.created_at}].map((e) => ({ a, e })))
                    .sort((x, y) =>
                      y.e.created_at.localeCompare(x.e.created_at),
                    )
                    .slice(0, 1)
                    .map(({ a, e }) => (
                      <button
                        className="work-item"
                        key={e.id}
                        onClick={() => go("detail", a.id)}
                      >
                        <Icon name="check" />
                        <span>
                          <b>{eventName(e.kind)}</b>
                          <small>{a.supplier}</small>
                        </span>
                        <Icon name="chevron" size={17} />
                      </button>
                    ))}
                </aside>
              </div>
            </div>
          )}
          {screen === "voice" && (
            <section className="voice-page">
              <button className="back" onClick={() => go("home")}>
                <Icon name="back" size={18} />
                {t.home}
              </button>
              <div className="voice-grid">
                <div className="voice-main">
                  <div className={`voice-surface ${speaking?"speaking":status}`} aria-live="polite">
                    <div className="voice-top">
                      <span className="saathi">
                        <span className="wave">
                          <i />
                          <i />
                          <i />
                          <i />
                          <i />
                        </span>
                        {t.ask}
                      </span>
                      <span className="mode-badge">
                        {modeName}
                      </span>
                    </div>
                    <h1>
                      {status === "listening"
                        ? t.recording
                        : status === "processing"
                          ? t.processing
                          : status === "saved"
                            ? t.date
                            : status === "answer"
                              ? t.answer
                              : t.ready}
                    </h1>
                    {(draft?.agreement || (!draft && selected)) && <p>{(draft?.agreement || selected)?.supplier} · {(draft?.agreement || selected)?.material} · {kg((draft?.agreement || selected)!.agreed_g)} · {money((draft?.agreement || selected)!.rate_paise_per_kg)}/kg</p>}
                    <button
                      className="big-mic"
                      aria-label={
                        status === "listening"
                          ? t.stop
                          : mode === "sample"
                            ? t.samplePlay
                            : t.listen
                      }
                      onClick={record}
                      disabled={busy}
                    >
                      <Icon
                        name={status === "listening" ? "close" : "mic"}
                        size={34}
                      />
                    </button>
                    <p>
                      {mode === "sample"
                        ? t.samplePlay
                        : status === "listening"
                          ? t.stop
                          : t.listen}
                    </p>
                    {mode === "device" && <p>{localSpeech ? {en:"Your yard transcribes this recording locally.",hi:"यह आवाज़ आपके यार्ड के सर्वर पर समझी जाती है।",pa:"ਆਵਾਜ਼ ਤੁਹਾਡੇ ਯਾਰਡ ਦੇ ਸਰਵਰ ਉੱਤੇ ਸਮਝੀ ਜਾਂਦੀ ਹੈ।"}[lang] : voice.hint}</p>}
                  </div>
                  <form
                    className="compose"
                    onSubmit={(e) => {
                      e.preventDefault();
                      submit();
                    }}
                  >
                    <label htmlFor="words">{t.type}</label>
                    <Textarea autosize minRows={3}
                      id="words"
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={phrases[0]}
                      
                    />
                    <Button type="submit" className="primary" size="lg" color="var(--yard-action)" disabled={busy || !text.trim()}>
                      {busy ? t.processing : t.review}{" "}
                      <Icon name="chevron" size={18} />
                    </Button>
                  </form>
                  {!data?.privateYard && <details className="samples">
                    <summary>{t.samplePhrases}</summary>
                    {phrases.map((p, i) => (
                      <button
                        key={p}
                        onClick={() => {
                          setText(p);
                          submit(p);
                        }}
                      >
                        {i + 1}. {p}
                      </button>
                    ))}
                  </details>}
                </div>
                <div className="review-side" id="voice-review">
                  {draft ? (
                    <div className="review-card">
                      <div className="review-top">
                        <span className="eyebrow">{t.draft}</span>
                        <span className="status-dot">
                          {draft.question ? t.question : t.review}
                        </span>
                      </div>
                      <h2>{t.review}</h2>
                      {draft.intent === "purchase" && draft.fields.supplier && !draft.supplier_id && !draft.question && <p className="payment-note">{{en:"New supplier. Check the name before saving.",hi:"नया सप्लायर। सेव करने से पहले नाम जाँचें।",pa:"ਨਵਾਂ ਸਪਲਾਇਰ। ਸੇਵ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਨਾਂ ਜਾਂਚੋ।"}[lang]}</p>}
                      <p className="transcript">
                        <b>{t.heard}</b>
                        <br />“{draft.transcript}”
                      </p>
                      {draft.question && (
                        <div className="clarify">
                          <b>{t.question}</b>
                          <p>{localize(draft.question,lang)}</p>
                          {draft.choices.map((c, i) => (
                            <button
                              key={i}
                              disabled={busy}
                              onClick={() => patchDraft(c)}
                            >
                              {localize(c.label,lang)}
                              <Icon name="chevron" size={17} />
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="draft-fields">
                        {fieldSpec.map(([key, label, , unit]) => (
                          <div key={String(key)}>
                            <span>{localize(String(label),lang)}</span>
                            <strong>
                              {key === "supplier"
                                ? draft.supplier_id
                                  ? data?.suppliers.find(
                                      (s) => s.id === draft.supplier_id,
                                    )?.name || draft.fields.supplier
                                  : draft.fields.supplier || "—"
                                : key === "material"
                                  ? draft.fields.material || "—"
                                  : draft.fields[String(key)] === undefined
                                    ? "—"
                                    : key === "rate_paise_per_kg"
                                      ? money(draft.fields[String(key)]) + "/kg"
                                      : key === "amount_paise"
                                        ? money(draft.fields[String(key)])
                                        : key === "field"
                                          ? fieldLabel(draft.fields.field)
                                          : String(
                                              Number(
                                                draft.fields[String(key)],
                                              ) / Number(unit),
                                            ).replace(
                                              /\B(?=(\d{3})+(?!\d))/g,
                                              ",",
                                            ) +
                                            (Number(unit) === 1000
                                              ? " kg"
                                              : "")}
                            </strong>
                          </div>
                        ))}
                      </div>
                      {draft.intent === "delivery" && draft.preview && (
                        <div className="impact">
                          <div>
                            <span>{t.shortfall}</span>
                            <strong>{kg(draft.preview.shortfall_g)}</strong>
                          </div>
                          <div>
                            <span>{t.deliveredValue}</span>
                            <strong>
                              {money(draft.preview.delivered_paise)}
                            </strong>
                          </div>
                        </div>
                      )}
                      {draft.intent === "deduction" && draft.preview && (
                        <div className="impact">
                          <div>
                            <span>{t.payableWeight}</span>
                            <strong>{kg(draft.preview.payable_g)}</strong>
                          </div>
                          <div>
                            <span>{t.payable}</span>
                            <strong>
                              {money(draft.preview.payable_paise)}
                            </strong>
                          </div>
                        </div>
                      )}
                      {draft.intent === "purchase" && draft.preview && (
                        <div className="impact">
                          <div>
                            <span>{t.expectedValue}</span>
                            <strong>
                              {money(draft.preview.expected_paise)}
                            </strong>
                          </div>
                        </div>
                      )}
                      {draft.intent === "payment" && draft.preview && (
                        <div className="impact">
                          <div>
                            <span>{t.balance}</span>
                            <strong>
                              {money(draft.preview.balance_paise)}
                            </strong>
                          </div>
                        </div>
                      )}
                      {draft.intent === "correction" && draft.correction && (
                        <div className="impact">
                          <div>
                            <span>
                              {fieldLabel(draft.correction.field)} · before
                            </span>
                            <strong>
                              {["amount_paise", "rate_paise_per_kg"].includes(
                                draft.correction.field,
                              )
                                ? money(draft.correction.old_value)
                                : kg(draft.correction.old_value)}
                            </strong>
                          </div>
                          <div>
                            <span>
                              {fieldLabel(draft.correction.field)} · after
                            </span>
                            <strong>
                              {["amount_paise", "rate_paise_per_kg"].includes(
                                draft.correction.field,
                              )
                                ? money(draft.correction.new_value)
                                : kg(draft.correction.new_value)}
                            </strong>
                          </div>
                          {draft.preview && (
                            <div>
                              <span>{t.balance}</span>
                              <strong>
                                {money(draft.preview.balance_paise)}
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                      {draft.intent === "payment" && (
                        <p className="payment-note">{t.noTransfer}</p>
                      )}
                      {edit ? (
                        <form
                          className="edit-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f: any = {};
                            for (const [key, , type, unit] of fieldSpec) {
                              const value = edit[String(key)];
                              f[String(key)] =
                                type === "number"
                                  ? Math.round(Number(value) * Number(unit))
                                  : value;
                            }
                            patchDraft({ fields: f });
                          }}
                        >
                          {fieldSpec.map(([key, label, type, unit]) => (
                            <label key={String(key)}>
                              {localize(String(label),lang)}
                              <input
                                type={String(type)}
                                value={edit[String(key)] ?? ""}
                                step={type === "number" ? "any" : undefined}
                                onChange={(e) =>
                                  setEdit({
                                    ...edit,
                                    [String(key)]: e.target.value,
                                  })
                                }
                              />
                            </label>
                          ))}
                          <button className="secondary" disabled={busy}>
                            {t.update}
                          </button>
                        </form>
                      ) : (
                        <button
                          className="text-button"
                          onClick={() =>
                            setEdit(
                              Object.fromEntries(
                                fieldSpec.map(([key, , , unit]) => [
                                  key,
                                  typeof draft.fields[String(key)] === "number"
                                    ? draft.fields[String(key)] / Number(unit)
                                    : draft.fields[String(key)] || "",
                                ]),
                              ),
                            )
                          }
                        >
                          <Icon name="edit" size={18} />
                          {t.correct}
                        </button>
                      )}
                      {!draft.question && !edit && mode !== "sample" && <p>{voice.confirm}</p>}
                      {!edit && <div className="review-voice-tools">
                        <button type="button" className="text-button" disabled={busy} onClick={readback}><Icon name="volume" size={18}/>{speaking ? t.stopRead : {en:"Hear review",hi:"विवरण सुनें",pa:"ਵੇਰਵਾ ਸੁਣੋ"}[lang]}</button>
                        {mode !== "sample" && <button type="button" className="text-button" onClick={record} disabled={busy}><Icon name="mic" size={18}/>{status === "listening" ? t.stop : {en:"Speak a reply",hi:"बोलकर जवाब दें",pa:"ਬੋਲ ਕੇ ਜਵਾਬ ਦਿਓ"}[lang]}</button>}
                      </div>}
                      <div className="review-actions">
                        <button
                          className="primary"
                          disabled={busy || !!draft.question || !!edit}
                          onClick={save}
                        >
                          {t.save}
                        </button>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={cancel}
                        >
                          {t.cancel}
                        </button>
                      </div>
                    </div>
                  ) : answer?.kind === "query-clarify" ? (
                    <div className="review-card">
                      <h2>{localize(answer.question,lang)}</h2>
                      {answer.choices.map((c: any) => (
                        <button
                          className="choice"
                          key={c.supplier_id}
                          onClick={async () => {
                            try {
                              setAnswer(
                                await call("/api/query", "POST", {
                                  supplier_id: c.supplier_id,
                                }),
                              );
                            } catch (e: any) {
                              setError(e.message);
                            }
                          }}
                        >
                          {localize(c.label,lang)}
                          <Icon name="chevron" size={17} />
                        </button>
                      ))}
                    </div>
                  ) : answer ? (
                    <div className="answer-card">
                      <span className="eyebrow">{t.answer}</span>
                      <h2>{answer.supplier?.name}</h2>
                      <strong className="answer-amount">
                        {money(answer.balance_paise)}
                      </strong>
                      <div className="impact">
                        <div>
                          <span>{t.payable}</span>
                          <strong>{money(answer.payable_paise)}</strong>
                        </div>
                        <div>
                          <span>{t.paid}</span>
                          <strong>− {money(answer.paid_paise)}</strong>
                        </div>
                      </div>
                      <button className="secondary" onClick={readback}>
                        <Icon name={speaking ? "close" : "volume"} size={18} />
                        {speaking ? t.stopRead : t.speakAnswer}
                      </button>
                      {answer.agreements?.map((a: Agreement) => (
                        <button
                          className="choice"
                          key={a.id}
                          onClick={() => go("detail", a.id)}
                        >
                          {a.material} · {t.inspect}
                          <Icon name="chevron" size={17} />
                        </button>
                      ))}
                    </div>
                  ) : status === "saved" ? (
                    <div className="saved-card">
                      <Icon name="check" size={28} />
                      <h2>{t.date}</h2>
                      <p>{t.history}</p>
                      <button
                        className="secondary"
                        onClick={() => go("detail", activeId || undefined)}
                      >
                        {t.view}
                      </button>
                    </div>
                  ) : (
                    <div className="placeholder">
                      <h2>{t.review}</h2>
                      <p>{t.noDraft}</p>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
          {screen === "records" && (
            <section className="section">
              <h1>{t.records}</h1>
              <div className="toolbar">
                <TextInput leftSection={<IconSearch size={17}/>}
                  aria-label={t.search}
                  placeholder={t.search}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <SegmentedControl aria-label={t.records} value={filter} onChange={setFilter} data={[{value:"all",label:t.all},{value:"open",label:t.open},{value:"settled",label:t.settled}]} />
              </div>
              <div className="record-list">
                {data?.agreements
                  .filter((a) =>
                    `${a.supplier} ${a.material}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .filter(
                    (a) =>
                      filter === "all" ||
                      (filter === "settled"
                        ? a.status === "Settled"
                        : a.status !== "Settled"),
                  )
                  .map((a) => (
                    <button
                      className="record-row"
                      key={a.id}
                      onClick={() => go("detail", a.id)}
                    >
                      <span className="avatar">
                        {a.supplier
                          .split(" ")
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <span className="record-copy">
                        <b>{a.supplier}</b>
                        <small>
                          {a.material} · {kg(a.agreed_g)} ·{" "}
                          {statusLabel(a.status)}
                        </small>
                      </span>
                      <strong>
                        {money(
                          a.delivered_g ? a.balance_paise : a.expected_paise,
                        )}
                      </strong>
                      <Icon name="chevron" size={18} />
                    </button>
                  ))}
                {!data?.agreements.some(
                  (a) =>
                    `${a.supplier} ${a.material}`
                      .toLowerCase()
                      .includes(search.toLowerCase()) &&
                    (filter === "all" ||
                      (filter === "settled"
                        ? a.status === "Settled"
                        : a.status !== "Settled")),
                ) && <p className="empty">{t.noRecords}</p>}
              </div>
            </section>
          )}
          {screen === "detail" && detail && (
            <section className="section">
              <button className="back" onClick={() => go("records")}>
                <Icon name="back" size={18} />
                {t.records}
              </button>
              <div className="detail-head">
                <div>
                  <h1>{detail.supplier}</h1>
                  <p>
                    {detail.material} · {kg(detail.agreed_g)} ·{" "}
                    {money(detail.rate_paise_per_kg)}/kg
                  </p>
                </div>
                <span className="tag">{statusLabel(detail.status)}</span>
              </div>
              <div className="balance-panel">
                <span>{t.balance}</span>
                <strong>
                  {detail.delivered_g ? money(detail.balance_paise) : t.noMoney}
                </strong>
              </div>
              <h2>{t.inspect}</h2>
              <div className="math">
                <div>
                  <span>
                    {t.agreed} × {money(detail.rate_paise_per_kg)}/kg
                  </span>
                  <b>{money(detail.expected_paise)}</b>
                </div>
                <div>
                  <span>
                    {t.received} · {kg(detail.delivered_g)}
                  </span>
                  <b>{money(detail.delivered_paise)}</b>
                </div>
                <div>
                  <span>{t.shortfall}</span>
                  <b>{kg(detail.shortfall_g)}</b>
                </div>
                <div>
                  <span>
                    {t.deduction} · {kg(detail.deduction_g)}
                  </span>
                  <b>
                    −{" "}
                    {money(
                      Math.round(
                        (detail.deduction_g * detail.rate_paise_per_kg) / 1000,
                      ),
                    )}
                  </b>
                </div>
                <div>
                  <span>
                    {t.payableWeight} · {kg(detail.payable_g)}
                  </span>
                  <b>{money(detail.payable_paise)}</b>
                </div>
                <div>
                  <span>{t.paid}</span>
                  <b>− {money(detail.paid_paise)}</b>
                </div>
                <div className="total">
                  <span>{t.balance}</span>
                  <b>{money(detail.balance_paise)}</b>
                </div>
              </div>
              <h2>{t.history}</h2>
              <div className="timeline">
                {[...detail.events].reverse().map((e) => (
                  <div className="timeline-item" key={e.id}>
                    <div>
                      <span className="timeline-icon">
                        <Icon
                          name={
                            e.kind === "delivery"
                              ? "truck"
                              : e.kind === "correction"
                                ? "edit"
                                : "check"
                          }
                          size={19}
                        />
                      </span>
                      <div>
                        <b>{eventName(e.kind)}</b>
                        <small>
                          {new Date(e.created_at).toLocaleString(
                            lang === "en"
                              ? "en-IN"
                              : lang === "hi"
                                ? "hi-IN"
                                : "pa-IN",
                          )}
                        </small>
                      </div>
                    </div>
                    <details>
                      <summary>{t.source}</summary>
                      <p>“{e.source_transcript}”</p>
                      {e.kind === "correction" && (
                        <p>
                          {JSON.parse(e.data).field}:{" "}
                          {JSON.parse(e.data).old_value} →{" "}
                          {JSON.parse(e.data).value}
                        </p>
                      )}
                    </details>
                    <button
                      className="text-button"
                      onClick={() => {
                        go("voice", detail.id);
                        correctionTarget.current = e.id;
                        setText(`Correct ${e.kind} for ${detail.supplier}: `);
                      }}
                    >
                      {t.correction}
                    </button>
                  </div>
                ))}
                <div className="timeline-item original">
                  <div>
                    <span className="timeline-icon">
                      <Icon name="records" size={19} />
                    </span>
                    <div>
                      <b>{t.purchase}</b>
                      <small>
                        {new Date(detail.created_at).toLocaleString("en-IN")}
                      </small>
                    </div>
                  </div>
                  <details>
                    <summary>{t.source}</summary>
                    <p>“{detail.source_transcript}”</p>
                  </details>
                </div>
              </div>
              <div className="detail-actions">
                <button
                  className="primary"
                  onClick={() => go("voice", detail.id)}
                >
                  {t.try}
                </button>
                <button
                  className="secondary"
                  onClick={() => go("supplier", detail.id)}
                >
                  {t.supBalance}
                </button>
              </div>
            </section>
          )}
          {screen === "suppliers" && (
            <section className="section">
              <h1>{t.suppliers}</h1>
              <p className="subtitle">{t.supBalance}</p>
              <div className="record-list">
                {data?.suppliers.map((s) => {
                  const list = data.agreements.filter(
                      (a) => a.supplier_id === s.id,
                    ),
                    amount = list.reduce((n, a) => n + a.balance_paise, 0);
                  return (
                    <button
                      className="record-row"
                      key={s.id}
                      onClick={() => {
                        setActiveSupplierId(s.id);
                        setActiveId(list[0]?.id || null);
                        go("supplier");
                      }}
                    >
                      <span className="avatar">
                        {s.name
                          .split(" ")
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <span className="record-copy">
                        <b>{s.name}</b>
                        <small>
                          {s.city} · {list.length} {t.records.toLowerCase()}
                        </small>
                      </span>
                      <strong>{money(amount)}</strong>
                      <Icon name="chevron" size={18} />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
          {screen === "supplier" && (
            <section className="section">
              <button className="back" onClick={() => go("suppliers")}>
                <Icon name="back" size={18} />
                {t.suppliers}
              </button>
              <h1>
                {data?.suppliers.find((s) => s.id === activeSupplierId)?.name}
              </h1>
              <div className="balance-panel">
                <span>{t.balance}</span>
                <strong>
                  {money(
                    data?.agreements
                      .filter((a) => a.supplier_id === activeSupplierId)
                      .reduce((n, a) => n + a.balance_paise, 0) || 0,
                  )}
                </strong>
              </div>
              <h2>{t.records}</h2>
              {data?.agreements
                .filter((a) => a.supplier_id === activeSupplierId)
                .map((a) => (
                  <button
                    className="record-row"
                    key={a.id}
                    onClick={() => go("detail", a.id)}
                  >
                    <span className="record-copy">
                      <b>{a.material}</b>
                      <small>
                        {kg(a.agreed_g)} · {statusLabel(a.status)}
                      </small>
                    </span>
                    <strong>{money(a.balance_paise)}</strong>
                    <Icon name="chevron" size={18} />
                  </button>
                ))}
            </section>
          )}
          {screen === "help" && (
            <section className="section help-page">
              <h1>{t.help}</h1>
              <p className="subtitle">Hindi · ਪੰਜਾਬੀ · English</p>
              <h2>{t.language}</h2>
              <div className="language-options">
                {(
                  [
                    ["en", "English"],
                    ["hi", "हिन्दी"],
                    ["pa", "ਪੰਜਾਬੀ"],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    className={lang === code ? "active" : ""}
                    key={code}
                    onClick={() => {
                      setLang(code);
                      localStorage.setItem("ss-lang", code);
                    }}
                  >
                    {label}
                    {lang === code && <Icon name="check" size={20} />}
                  </button>
                ))}
              </div>
              <h2>{localize("Voice mode",lang)}</h2>
              <div className="language-options">
                {(
                  [
                    ["device", data?.providers.localSpeech && lang !== "pa" ? localName : voice.device],
                    ["sample", t.sample],
                    ["live", t.live],
                  ] as const
                ).filter(([code]) => (code !== "sample" || !data?.privateYard) && (code !== "live" || !data?.publicDemo)).map(([code, label]) => (
                  <button
                    className={mode === code ? "active" : ""}
                    key={code}
                    onClick={() => {
                      setMode(code);
                      localStorage.setItem("ss-mode", code);
                    }}
                  >
                    {label}
                    {mode === code && <Icon name="check" size={20} />}
                  </button>
                ))}
              </div>
              <div className="help-box">
                <h2>{t.micHelp}</h2>
                <p>{t.helpText}</p>
                <p>
                  Speech: Sarvam Saaras v4. Interpretation: Claude Haiku structured
                  output.{" "}
                  {data?.providers.speech
                    ? "Speech key ready."
                    : "Speech key missing."}{" "}
                  {data?.providers.model
                    ? "Model key ready."
                    : "Model key missing."}
                </p>
              </div>
            </section>
          )}
        </div>
      </main>
      <nav className="bottom-nav">
        {(
          [
            ["home", t.home, "home"],
            ["records", t.records, "records"],
            ["voice", t.speak, "mic"],
            ["suppliers", t.suppliers, "users"],
            ["help", t.helpShort, "help"],
          ] as const
        ).map(([s, label, ico]) => (
          <button
            key={s}
            data-screen={s}
            className={screen === s ? "active" : ""}
            onClick={() => go(s)}
          >
            <Icon name={ico} size={23} />
            <span>{localize(String(label),lang)}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

