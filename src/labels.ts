const labels:Record<string,[string,string]> = {
  "Supplier":["सप्लायर","ਸਪਲਾਇਰ"], "Material":["माल","ਮਾਲ"],"Rate (₹/kg)":["दर (₹/kg)","ਦਰ (₹/kg)"],
  "Net weight (kg)":["शुद्ध वजन (kg)","ਸ਼ੁੱਧ ਵਜ਼ਨ (kg)"],"Voice mode":["आवाज़ का मोड","ਆਵਾਜ਼ ਦਾ ਮੋਡ"],
  "Field":["विवरण","ਵੇਰਵਾ"],"New payment (₹)":["सही भुगतान (₹)","ਸਹੀ ਭੁਗਤਾਨ (₹)"],
  "New weight (kg)":["सही वजन (kg)","ਸਹੀ ਵਜ਼ਨ (kg)"],"New rate (₹/kg)":["सही दर (₹/kg)","ਸਹੀ ਦਰ (₹/kg)"],
  "Which supplier did you mean?":["आप किस सप्लायर की बात कर रहे हैं?","ਤੁਸੀਂ ਕਿਸ ਸਪਲਾਇਰ ਦੀ ਗੱਲ ਕਰ ਰਹੇ ਹੋ?"],
  "Which supplier balance?":["किस सप्लायर का बकाया चाहिए?","ਕਿਸ ਸਪਲਾਇਰ ਦਾ ਬਕਾਇਆ ਚਾਹੀਦਾ ਹੈ?"],
  "Which supplier is this purchase from?":["किससे माल खरीदा?","ਮਾਲ ਕਿਸ ਕੋਲੋਂ ਖਰੀਦਿਆ?"],
  "What material did you buy?":["कौन सा माल खरीदा?","ਕਿਹੜਾ ਮਾਲ ਖਰੀਦਿਆ?"],
  "Which weight did you mean?":["सही वजन कौन सा है?","ਸਹੀ ਵਜ਼ਨ ਕਿਹੜਾ ਹੈ?"],
  "How many kilograms did you agree to buy?":["कितने किलो का सौदा हुआ?","ਕਿੰਨੇ ਕਿਲੋ ਦਾ ਸੌਦਾ ਹੋਇਆ?"],
  "What is the rate per kilogram?":["प्रति किलो दर क्या है?","ਪ੍ਰਤੀ ਕਿਲੋ ਦਰ ਕੀ ਹੈ?"],
  "Which agreement should this update use?":["यह किस सौदे में दर्ज करें?","ਇਹ ਕਿਸ ਸੌਦੇ ਵਿੱਚ ਦਰਜ ਕਰੀਏ?"],
  "Which agreement should this use?":["कौन सा सौदा चुनें?","ਕਿਹੜਾ ਸੌਦਾ ਚੁਣੀਏ?"],
  "What was the net received weight in kilograms?":["गाड़ी में कितना शुद्ध वजन आया?","ਗੱਡੀ ਵਿੱਚ ਕਿੰਨਾ ਸ਼ੁੱਧ ਵਜ਼ਨ ਆਇਆ?"],
  "Is more material coming?":["क्या और माल आना है?","ਕੀ ਹੋਰ ਮਾਲ ਆਉਣਾ ਹੈ?"],
  "Final delivery · close delivery stage":["अंतिम डिलीवरी · और माल नहीं आएगा","ਆਖ਼ਰੀ ਡਿਲਿਵਰੀ · ਹੋਰ ਮਾਲ ਨਹੀਂ ਆਵੇਗਾ"],
  "Partial delivery · more coming":["आंशिक डिलीवरी · और माल आएगा","ਅਧੂਰੀ ਡਿਲਿਵਰੀ · ਹੋਰ ਮਾਲ ਆਵੇਗਾ"],
  "How many kilograms of impurity should be deducted?":["मिलावट के कितने किलो काटें?","ਮਿਲਾਵਟ ਦੇ ਕਿੰਨੇ ਕਿਲੋ ਕੱਟੀਏ?"],
  "How much has already been paid in rupees?":["कितने रुपये दे चुके हैं?","ਕਿੰਨੇ ਰੁਪਏ ਦੇ ਚੁੱਕੇ ਹੋ?"],
  "Which saved value should change, and to what number?":["कौन सा दर्ज मान सुधारें और कितना करें?","ਕਿਹੜਾ ਦਰਜ ਅੰਕ ਬਦਲੀਏ ਤੇ ਕਿੰਨਾ ਕਰੀਏ?"]
};
export function label(value:string,lang:string) {
  return lang==="en"?value:labels[value]?.[lang==="hi"?0:1]??value;
}
