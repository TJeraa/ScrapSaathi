export type DeviceRecognizer = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{transcript:string}>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

export function deviceRecognizer() {
  const browser = window as Window & {
    SpeechRecognition?: new () => DeviceRecognizer;
    webkitSpeechRecognition?: new () => DeviceRecognizer;
  };
  const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  return Recognition ? new Recognition() : null;
}

export const voiceCopy = {
  en: {device:"Device dictation", fallback:"Tap the update field and dictate with Wispr Flow or your keyboard microphone.", failure:"No transcript came through. Try again or dictate into the update field.", denied:"Microphone access was denied. Allow it in browser settings or use keyboard dictation.", hint:"Your browser provides dictation and may process audio online.", confirm:"After checking the figures, say “save this record” or tap Save.", stop:"Stop dictation", empty:"Your first confirmed purchase will appear here."},
  hi: {device:"डिवाइस से बोलें", fallback:"अपडेट बॉक्स पर टैप करें और Wispr Flow या कीबोर्ड के माइक से बोलें।", failure:"शब्द सुनाई नहीं दिए। फिर बोलें या अपडेट बॉक्स में लिखें।", denied:"माइक की अनुमति नहीं मिली। ब्राउज़र सेटिंग में अनुमति दें या कीबोर्ड से बोलें।", hint:"आपका ब्राउज़र आवाज़ समझने के लिए इंटरनेट का उपयोग कर सकता है।", confirm:"रकम जाँचें, फिर “सेव करो” बोलें या सेव पर टैप करें।", stop:"बोलना बंद करें", empty:"आपकी पहली पक्की खरीद यहाँ दिखेगी।"},
  pa: {device:"ਡਿਵਾਈਸ ਨਾਲ ਬੋਲੋ", fallback:"ਅੱਪਡੇਟ ਬਾਕਸ ਦਬਾਓ ਅਤੇ Wispr Flow ਜਾਂ ਕੀਬੋਰਡ ਦੇ ਮਾਈਕ ਨਾਲ ਬੋਲੋ।", failure:"ਸ਼ਬਦ ਸੁਣਾਈ ਨਹੀਂ ਦਿੱਤੇ। ਮੁੜ ਕੋਸ਼ਿਸ਼ ਕਰੋ ਜਾਂ ਬਾਕਸ ਵਿੱਚ ਲਿਖੋ।", denied:"ਮਾਈਕ ਦੀ ਇਜਾਜ਼ਤ ਨਹੀਂ ਮਿਲੀ। ਬ੍ਰਾਊਜ਼ਰ ਸੈਟਿੰਗਾਂ ਵਿੱਚ ਇਜਾਜ਼ਤ ਦਿਓ ਜਾਂ ਕੀਬੋਰਡ ਰਾਹੀਂ ਬੋਲੋ।", hint:"ਤੁਹਾਡਾ ਬ੍ਰਾਊਜ਼ਰ ਆਵਾਜ਼ ਸਮਝਣ ਲਈ ਇੰਟਰਨੈੱਟ ਵਰਤ ਸਕਦਾ ਹੈ।", confirm:"ਰਕਮ ਵੇਖ ਕੇ “ਸੇਵ ਕਰੋ” ਬੋਲੋ ਜਾਂ ਸੇਵ ਦਬਾਓ।", stop:"ਬੋਲਣਾ ਬੰਦ ਕਰੋ", empty:"ਤੁਹਾਡੀ ਪਹਿਲੀ ਪੱਕੀ ਖਰੀਦ ਇੱਥੇ ਦਿਖੇਗੀ।"},
};
