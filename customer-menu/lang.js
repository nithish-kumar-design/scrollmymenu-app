// English, Hindi and Telugu for the sample menu. No service is called: the words are written here.
// Only the built-in sample has translations, so a store's own menu (window.CRAVELY_STORE) is left alone.
// Draft translations: have a Hindi and a Telugu speaker check them.
(function () {
  if (window.CRAVELY_STORE) return;
  var KEY = 'smm_lang', LANGS = [['en', 'English'], ['hi', 'हिन्दी'], ['te', 'తెలుగు']];

  // screen words: English | Hindi | Telugu
  var UI = `Starters|स्टार्टर|స్టార్టర్లు
Soups|सूप|సూప్‌లు
Snacks|नाश्ता|స్నాక్స్
Salads|सलाद|సలాడ్‌లు
Mains|मुख्य व्यंजन|ప్రధాన వంటకాలు
Breads|रोटी-नान|రొట్టెలు
Rice|चावल|అన్నం వంటకాలు
Noodles|नूडल्स|నూడుల్స్
Burgers|बर्गर|బర్గర్లు
Pizza|पिज़्ज़ा|పిజ్జా
Sandwiches|सैंडविच|శాండ్‌విచ్‌లు
Drinks|पेय|పానీయాలు
Shakes|शेक|షేక్‌లు
Sweets|मिठाई|స్వీట్లు
Combos|कॉम्बो|కాంబోలు
Veg|शाकाहारी|శాకాహారం
Non-veg|मांसाहारी|మాంసాహారం
Egg|अंडा|గుడ్డు
Bestseller|बेस्टसेलर|బెస్ట్‌సెల్లర్
Popular|लोकप्रिय|ప్రజాదరణ పొందింది
New|नया|కొత్తది
Offer|ऑफ़र|ఆఫర్
Offers|ऑफ़र|ఆఫర్లు
Chef's pick|शेफ़ की पसंद|చెఫ్ ఎంపిక
Recommended|सुझाया गया|సిఫార్సు చేసినది
Not available|उपलब्ध नहीं|అందుబాటులో లేదు
Browse the menu|मेनू देखें|మెనూ చూడండి
Clear|सब हटाएँ|అన్నీ తొలగించు
Keep browsing|देखते रहें|చూస్తూ ఉండండి
Made with|इससे बना|దీనితో తయారైంది
My list|मेरी सूची|నా జాబితా
Tap Save on any item to add it here.|किसी भी आइटम को यहाँ जोड़ने के लिए सेव दबाएँ।|ఇక్కడ చేర్చడానికి ఏదైనా ఐటమ్‌పై సేవ్ నొక్కండి.
Touch anywhere to begin|शुरू करने के लिए कहीं भी छुएँ|ప్రారంభించడానికి ఎక్కడైనా తాకండి
Undo|वापस लाएँ|రద్దు చేయి
Your list is empty|आपकी सूची खाली है|మీ జాబితా ఖాళీగా ఉంది
List cleared|सूची खाली की गई|జాబితా ఖాళీ చేయబడింది
Swipe up for the next item|अगले आइटम के लिए ऊपर स्वाइप करें|తర్వాతి ఐటమ్ కోసం పైకి స్వైప్ చేయండి
Swipe sideways for categories|श्रेणियों के लिए बाएँ-दाएँ स्वाइप करें|విభాగాల కోసం పక్కకు స్వైప్ చేయండి
Double-tap to save an item|आइटम सेव करने के लिए दो बार टैप करें|ఐటమ్ సేవ్ చేయడానికి రెండుసార్లు తాకండి
Show only|केवल दिखाएँ|ఇవి మాత్రమే చూపు
All items|सभी आइटम|అన్ని ఐటమ్‌లు
Search the menu|मेनू में खोजें|మెనూలో వెతకండి
Type a name to search.|खोजने के लिए नाम लिखें।|వెతకడానికి పేరు టైప్ చేయండి.
Close|बंद करें|మూసివేయి
Rate us|हमें रेटिंग दें|మాకు రేటింగ్ ఇవ్వండి
Change rating|रेटिंग बदलें|రేటింగ్ మార్చండి
How was your experience?|आपका अनुभव कैसा रहा?|మీ అనుభవం ఎలా ఉంది?
Would you visit again?|क्या आप फिर आएँगे?|మీరు మళ్ళీ వస్తారా?
Great|बढ़िया|చాలా బాగుంది
Okay|ठीक|పర్వాలేదు
Poor|खराब|బాగాలేదు
Yes|हाँ|అవును
No|नहीं|కాదు
Anything else? (optional)|और कुछ? (वैकल्पिक)|ఇంకేమైనా? (ఐచ్ఛికం)
Type here|यहाँ लिखें|ఇక్కడ టైప్ చేయండి
Send|भेजें|పంపండి
Update|अपडेट करें|అప్‌డేట్ చేయండి
Thank you!|धन्यवाद!|ధన్యవాదాలు!
Back to the menu|मेनू पर लौटें|మెనూకి తిరిగి వెళ్ళు
Also review us on Google|Google पर भी समीक्षा दें|Googleలో కూడా సమీక్ష రాయండి
We could not send it. Please try again in a while.|भेजा नहीं जा सका। थोड़ी देर बाद कोशिश करें।|పంపలేకపోయాము. కొద్దిసేపటి తర్వాత ప్రయత్నించండి.
Free dessert with any main course today|आज किसी भी मुख्य व्यंजन के साथ मिठाई मुफ़्त|ఈ రోజు ఏ ప్రధాన వంటకంతోనైనా స్వీట్ ఉచితం
Family combo: 2 mains, 4 naan and 1 sweet at a special price|फ़ैमिली कॉम्बो: 2 मुख्य व्यंजन, 4 नान और 1 मिठाई खास दाम पर|ఫ్యామిలీ కాంబో: 2 ప్రధాన వంటకాలు, 4 నాన్‌లు, 1 స్వీట్ ప్రత్యేక ధరకు`;

  // dishes: English name|Hindi|Telugu, then its description in the same order (when it has one)
  var DISHES = `Paneer Tikka|पनीर टिक्का|పనీర్ టిక్కా
Charred paneer with mint chutney|पुदीने की चटनी के साथ भुना पनीर|పుదీనా చట్నీతో కాల్చిన పనీర్
Chicken 65|चिकन 65|చికెన్ 65
Spicy fried chicken with curry leaves|करी पत्ते वाला तीखा तला चिकन|కరివేపాకుతో కారంగా వేయించిన చికెన్
Hara Bhara Kebab|हरा भरा कबाब|హరా భరా కబాబ్
Crispy Fish Fingers with Tartare Dip|टार्टर डिप के साथ कुरकुरे फ़िश फ़िंगर्स|టార్టర్ డిప్‌తో క్రిస్పీ ఫిష్ ఫింగర్స్
Golden fried fish strips, tartare and lemon|सुनहरी तली मछली, टार्टर सॉस और नींबू|బంగారు రంగులో వేయించిన చేప ముక్కలు, టార్టర్ సాస్, నిమ్మకాయ
Chilli Paneer Dry|चिली पनीर ड्राई|చిల్లీ పనీర్ డ్రై
Indo-Chinese style, tossed with capsicum|शिमला मिर्च के साथ इंडो-चाइनीज़ अंदाज़|క్యాప్సికమ్‌తో ఇండో-చైనీస్ పద్ధతిలో
Tomato Soup|टमाटर सूप|టమాటా సూప్
Sweet Corn Soup|स्वीट कॉर्न सूप|స్వీట్ కార్న్ సూప్
Creamy corn with pepper|काली मिर्च वाला मलाईदार कॉर्न|మిరియాలతో క్రీమీ మొక్కజొన్న
Cream of Mushroom|क्रीम ऑफ़ मशरूम|క్రీమ్ ఆఫ్ మష్రూమ్
Samosa|समोसा|సమోసా
Two crisp pastries with potato filling|आलू भरे दो कुरकुरे समोसे|బంగాళాదుంప కూరతో రెండు కరకరలాడే సమోసాలు
Veg Cutlet|वेज कटलेट|వెజ్ కట్‌లెట్
Pakora Platter|पकौड़ा प्लैटर|పకోడీ ప్లేటర్
A generous mixed platter of crispy onion, potato, spinach and paneer pakoras, fried fresh to order in cold-pressed oil and served piping hot with mint chutney, tamarind sauce, fried green chillies and a wedge of lemon. Perfect for sharing between two or three people on a rainy evening.|प्याज़, आलू, पालक और पनीर के कुरकुरे पकौड़ों की भरपूर प्लेट, ऑर्डर पर कोल्ड-प्रेस्ड तेल में ताज़ा तली और गरमागरम परोसी जाती है, पुदीना चटनी, इमली सॉस, तली हरी मिर्च और नींबू के साथ। बरसाती शाम में दो-तीन लोगों के लिए बढ़िया।|ఉల్లిపాయ, బంగాళాదుంప, పాలకూర, పనీర్ పకోడీల పెద్ద ప్లేటు. ఆర్డర్ ఇచ్చాక కోల్డ్ ప్రెస్డ్ నూనెలో వేయించి, పుదీనా చట్నీ, చింతపండు సాస్, వేయించిన పచ్చిమిర్చి, నిమ్మ ముక్కతో వేడిగా వడ్డిస్తాం. వర్షం పడే సాయంత్రం ఇద్దరు ముగ్గురు పంచుకోవడానికి సరైనది.
Masala Dosa|मसाला डोसा|మసాలా దోశ
Crisp rice crepe with spiced potato, sambar and two chutneys|मसालेदार आलू, सांभर और दो चटनियों के साथ कुरकुरा डोसा|మసాలా బంగాళాదుంప, సాంబార్, రెండు చట్నీలతో కరకరలాడే దోశ
Steamed Veg Momos|स्टीम्ड वेज मोमोज़|ఆవిరి వెజ్ మోమోస్
Six pieces with fiery red chilli dip|तीखी लाल मिर्च चटनी के साथ छह पीस|కారమైన ఎర్ర మిర్చి చట్నీతో ఆరు ముక్కలు
Garden Salad|गार्डन सलाद|గార్డెన్ సలాడ్
Greek Salad|ग्रीक सलाद|గ్రీక్ సలాడ్
Feta, olives, cucumber and tomato|फ़ेटा चीज़, जैतून, खीरा और टमाटर|ఫెటా చీజ్, ఆలివ్‌లు, దోసకాయ, టమాటా
Chicken Caesar Salad|चिकन सीज़र सलाद|చికెన్ సీజర్ సలాడ్
Grilled chicken, parmesan, croutons|ग्रिल्ड चिकन, पार्मेज़ान, क्रूटॉन|గ్రిల్డ్ చికెన్, పర్మేసన్, క్రూటాన్స్
Paneer Butter Masala|पनीर बटर मसाला|పనీర్ బటర్ మసాలా
Tomato cream gravy with soft paneer cubes|नरम पनीर के साथ टमाटर-क्रीम ग्रेवी|మెత్తని పనీర్ ముక్కలతో టమాటా క్రీమ్ గ్రేవీ
Dal Makhani|दाल मखनी|దాల్ మఖనీ
Black lentils simmered overnight with butter|रात भर मक्खन में धीमी पकी काली दाल|రాత్రంతా వెన్నతో నెమ్మదిగా ఉడికించిన మినుములు
Butter Chicken|बटर चिकन|బటర్ చికెన్
Tandoori chicken in a rich tomato butter gravy|टमाटर-मक्खन की गाढ़ी ग्रेवी में तंदूरी चिकन|చిక్కటి టమాటా బటర్ గ్రేవీలో తందూరీ చికెన్
Egg Curry|अंडा करी|కోడిగుడ్డు కూర
Boiled eggs in an onion tomato masala|प्याज़-टमाटर मसाले में उबले अंडे|ఉల్లి టమాటా మసాలాలో ఉడికించిన గుడ్లు
Kadai Paneer|कड़ाही पनीर|కడాయి పనీర్
Paneer tossed with peppers in a spiced masala|शिमला मिर्च और मसालों के साथ पनीर|క్యాప్సికమ్, మసాలాలతో పనీర్
Rogan Josh|रोगन जोश|రోగన్ జోష్
Slow-cooked Kashmiri lamb curry|धीमी आँच पर पकी कश्मीरी मटन करी|నెమ్మదిగా ఉడికించిన కాశ్మీరీ మటన్ కూర
Chana Masala|चना मसाला|చనా మసాలా
Palak Paneer|पालक पनीर|పాలక్ పనీర్
Creamy spinach gravy with paneer cubes|पनीर के साथ मलाईदार पालक ग्रेवी|పనీర్ ముక్కలతో క్రీమీ పాలకూర గ్రేవీ
Kerala Fish Curry|केरल फ़िश करी|కేరళ చేపల కూర
Coconut and raw mango gravy, curry leaves|नारियल और कच्चे आम की ग्रेवी, करी पत्ता|కొబ్బరి, పచ్చిమామిడి గ్రేవీ, కరివేపాకు
Slow Cooked Hyderabadi Dum Style Tandoori Chicken Half Portion with Mint Chutney and Onion Rings Served Sizzling|हैदराबादी दम स्टाइल तंदूरी चिकन (हाफ़), पुदीना चटनी और प्याज़ के साथ, गरमागरम|హైదరాబాదీ దమ్ స్టైల్ తందూరీ చికెన్ (హాఫ్), పుదీనా చట్నీ, ఉల్లి రింగులతో వేడివేడిగా
Marinated overnight in hung curd and spices|गाढ़े दही और मसालों में रात भर मैरिनेट|గట్టి పెరుగు, మసాలాలలో రాత్రంతా నానబెట్టినది
Butter Naan|बटर नान|బటర్ నాన్
Garlic Naan|लहसुन नान|గార్లిక్ నాన్
Topped with garlic and coriander|ऊपर से लहसुन और धनिया|పైన వెల్లుల్లి, కొత్తిమీర
Tandoori Roti|तंदूरी रोटी|తందూరీ రోటీ
Veg Dum Biryani|वेज दम बिरयानी|వెజ్ దమ్ బిర్యానీ
Saffron basmati, mint, served with raita|केसर बासमती और पुदीना, रायते के साथ|కుంకుమపువ్వు బాస్మతి, పుదీనా, రైతాతో
Veg Pulao|वेज पुलाव|వెజ్ పులావ్
Fragrant rice with seasonal vegetables|मौसमी सब्ज़ियों वाले खुशबूदार चावल|కాలానుగుణ కూరగాయలతో సువాసన అన్నం
Mutton Dum Biryani|मटन दम बिरयानी|మటన్ దమ్ బిర్యానీ
Slow-cooked in a sealed handi with saffron|बंद हांडी में केसर के साथ धीमी आँच पर पकी|మూత బిగించిన హండీలో కుంకుమపువ్వుతో నెమ్మదిగా వండినది
Jeera Rice|जीरा राइस|జీరా రైస్
Hakka Noodles|हक्का नूडल्स|హక్కా నూడుల్స్
Wok-tossed with vegetables|सब्ज़ियों के साथ तेज़ आँच पर टॉस किए|కూరగాయలతో వేడి కడాయిలో టాస్ చేసినవి
Chicken Schezwan Noodles|चिकन शेज़वान नूडल्स|చికెన్ షెజ్వాన్ నూడుల్స్
Singapore Noodles|सिंगापुर नूडल्स|సింగపూర్ నూడుల్స్
Thin vermicelli with curry powder|करी पाउडर वाली पतली सेवई|కర్రీ పొడితో సన్నని సేమియా
Veg Burger|वेज बर्गर|వెజ్ బర్గర్
Crisp patty, lettuce and cheese|कुरकुरी टिक्की, लेट्यूस और चीज़|కరకరలాడే ప్యాటీ, లెట్యూస్, చీజ్
Chicken Burger|चिकन बर्गर|చికెన్ బర్గర్
Double Patty Cheese Burger|डबल पैटी चीज़ बर्गर|డబుల్ ప్యాటీ చీజ్ బర్గర్
Two patties, melted cheddar, pickles, house sauce|दो पैटी, पिघला चेडर, अचारी खीरा, हमारी खास सॉस|రెండు ప్యాటీలు, కరిగిన చెడ్డర్, పికిల్స్, మా ప్రత్యేక సాస్
Margherita Pizza|मार्गरीटा पिज़्ज़ा|మార్గరీటా పిజ్జా
Tomato, mozzarella and basil|टमाटर, मोज़ेरेला और तुलसी|టమాటా, మొజరెల్లా, బేసిల్
Chicken Tikka Pizza|चिकन टिक्का पिज़्ज़ा|చికెన్ టిక్కా పిజ్జా
Paneer Makhani Pizza|पनीर मखनी पिज़्ज़ा|పనీర్ మఖనీ పిజ్జా
Creamy makhani sauce with paneer and onion|पनीर और प्याज़ के साथ मलाईदार मखनी सॉस|పనీర్, ఉల్లిపాయతో క్రీమీ మఖనీ సాస్
Veg Grilled Sandwich|वेज ग्रिल्ड सैंडविच|వెజ్ గ్రిల్డ్ శాండ్‌విచ్
Club Sandwich|क्लब सैंडविच|క్లబ్ శాండ్‌విచ్
Chicken, egg and lettuce, triple layer|चिकन, अंडा और लेट्यूस, तीन परतें|చికెన్, గుడ్డు, లెట్యూస్, మూడు పొరలు
Mango Lassi|मैंगो लस्सी|మామిడి లస్సీ
Thick and chilled, topped with pistachio|गाढ़ी और ठंडी, ऊपर से पिस्ता|చిక్కగా, చల్లగా, పైన పిస్తా
Fresh Lime Soda|फ्रेश लाइम सोडा|ఫ్రెష్ లైమ్ సోడా
Sweet or salted, with mint|मीठा या नमकीन, पुदीने के साथ|తీపి లేదా ఉప్పు, పుదీనాతో
Chai|चाय|చాయ్
Filter Coffee|फ़िल्टर कॉफ़ी|ఫిల్టర్ కాఫీ
Chocolate Shake|चॉकलेट शेक|చాక్లెట్ షేక్
Cold Coffee|कोल्ड कॉफ़ी|కోల్డ్ కాఫీ
Blended with ice cream|आइसक्रीम के साथ ब्लेंड की हुई|ఐస్‌క్రీమ్‌తో బ్లెండ్ చేసినది
Gulab Jamun|गुलाब जामुन|గులాబ్ జామూన్
Two warm pieces in cardamom syrup|इलायची की चाशनी में दो गरम पीस|యాలకుల పాకంలో రెండు వెచ్చని ముక్కలు
Rasmalai|रसमलाई|రసమలై
Soft paneer discs in saffron milk|केसर दूध में नरम छेने की टिक्कियाँ|కుంకుమపువ్వు పాలలో మెత్తని పనీర్ బిళ్ళలు
Kheer|खीर|పాయసం
Slow-cooked rice pudding with cardamom|इलायची वाली धीमी आँच की चावल की खीर|యాలకులతో నెమ్మదిగా ఉడికించిన బియ్యం పాయసం
Brownie with Hot Fudge and Vanilla Ice Cream|हॉट फ़ज और वनीला आइसक्रीम के साथ ब्राउनी|హాట్ ఫడ్జ్, వనిల్లా ఐస్‌క్రీమ్‌తో బ్రౌనీ
Warm brownie, hot fudge, vanilla scoop|गरम ब्राउनी, हॉट फ़ज, वनीला स्कूप|వేడి బ్రౌనీ, హాట్ ఫడ్జ్, వనిల్లా స్కూప్
Jalebi|जलेबी|జిలేబీ
Veg Thali|वेज थाली|వెజ్ థాలీ
Dal, two vegetables, rice, roti and sweet|दाल, दो सब्ज़ी, चावल, रोटी और मिठाई|పప్పు, రెండు కూరలు, అన్నం, రోటీ, స్వీట్
Mega Party Platter (Serves 10)|मेगा पार्टी प्लैटर (10 लोगों के लिए)|మెగా పార్టీ ప్లేటర్ (10 మందికి)
Starters, three mains, biryani, breads and desserts|स्टार्टर, तीन मुख्य व्यंजन, बिरयानी, रोटियाँ और मिठाई|స్టార్టర్లు, మూడు ప్రధాన వంటకాలు, బిర్యానీ, రొట్టెలు, స్వీట్లు`;

  var words = new Map(), names = new Map(), lastWasName = false;
  var load = function (table) { table.split('\n').forEach(function (line) { var p = line.split('|'); if (p.length === 3) words.set(p[0], { hi: p[1], te: p[2] }); }); };
  load(UI); load(DISHES);
  // a dish name is a line followed later by its description; names are the ones written in Title Case
  DISHES.split('\n').forEach(function (line) { var p = line.split('|'); var w = p[0].split(' '); if (w[0] === w[0].charAt(0).toUpperCase() + w[0].slice(1) && w.filter(function (x) { return /^[a-z]/.test(x) && !/^(with|and|of)$/.test(x); }).length === 0) names.set(p[0], 1); });

  // phrases with a name or a number inside them
  var PATTERNS = [
    [/^(\d+) items?$/, '$1 आइटम', '$1 ఐటమ్‌లు'],
    [/^(.+) removed$/, '$1 हटाया गया', '$1 తొలగించబడింది'],
    [/^Nothing matches “(.*)”\.$/, '“$1” नहीं मिला।', '“$1” దొరకలేదు.'],
    [/^Valid till (.+)$/, '$1 तक मान्य', '$1 వరకు చెల్లుతుంది'],
    [/^Your feedback reaches (.+)\.$/, 'आपकी राय $1 तक पहुँचेगी।', 'మీ అభిప్రాయం $1కి చేరుతుంది.'],
    [/^How was your visit to (.+)\?$/, '$1 में आपका अनुभव कैसा रहा?', '$1 సందర్శన ఎలా ఉంది?']
  ];

  var lang = 'en';
  try { lang = localStorage.getItem(KEY) || 'en'; } catch (e) { /* private mode */ }
  var tr = function (s) {
    if (lang === 'en') return s;
    var t = s.trim(), hit = words.get(t);
    if (hit) return s.replace(t, hit[lang]);
    var cross = /^(.+?)(\s+×)$/.exec(t); // the filter chip
    if (cross && words.get(cross[1])) return s.replace(cross[1], words.get(cross[1])[lang]);
    for (var i = 0; i < PATTERNS.length; i += 1) {
      var m = PATTERNS[i][0].exec(t);
      if (m) return s.replace(t, PATTERNS[i][lang === 'hi' ? 1 : 2].replace('$1', function () { return words.get(m[1]) ? words.get(m[1])[lang] : m[1]; }));
    }
    return s;
  };

  // search finds a dish by its name in any of the three languages
  window.SMM_LANG = { find: function (name) { var w = words.get(name); return w ? w.hi + ' ' + w.te : ''; } };

  function text(node) {
    var p = node.parentNode;
    if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName) || p.closest('[data-nolang]')) return;
    if (node.nodeValue !== node.__out) node.__en = node.nodeValue; // the page wrote new English here
    var out = tr(node.__en);
    if (node.nodeValue !== out) node.nodeValue = out;
    node.__out = out;
    var en = node.__en.trim(), show = lang !== 'en' && names.has(en) && out !== node.__en;
    if (show && p.getAttribute('data-en') !== en) p.setAttribute('data-en', en); // the English name stays underneath
    else if (!show && p.hasAttribute('data-en') && p.childNodes.length === 1) p.removeAttribute('data-en');
  }
  function attrs(el) {
    var v = el.getAttribute('placeholder');
    if (v === null) return;
    if (v !== el.__ph) el.__phEn = v;
    var out = tr(el.__phEn);
    el.__ph = out;
    if (v !== out) el.setAttribute('placeholder', out);
  }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(text);
    if (root.matches('[placeholder]')) attrs(root);
    root.querySelectorAll('[placeholder]').forEach(attrs);
  }
  function buttons() {
    var label = LANGS.filter(function (l) { return l[0] === lang; })[0][1];
    document.querySelectorAll('[data-smm-lang] span').forEach(function (s) { if (s.textContent !== label) s.textContent = label; });
  }
  function apply() { document.documentElement.lang = lang; walk(document.body); buttons(); }

  var menu = null;
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function openMenu(button) {
    closeMenu();
    var r = button.getBoundingClientRect();
    menu = document.createElement('div');
    menu.className = 'langmenu';
    menu.setAttribute('data-nolang', '');
    menu.setAttribute('role', 'menu');
    menu.style.top = (r.bottom + 6) + 'px';
    menu.style.right = Math.max(8, window.innerWidth - r.right) + 'px';
    LANGS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = l[1]; b.lang = l[0];
      b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(l[0] === lang));
      b.onclick = function () { lang = l[0]; try { localStorage.setItem(KEY, lang); } catch (e) { /* not kept */ } closeMenu(); apply(); };
      menu.appendChild(b);
    });
    document.body.appendChild(menu);
  }

  function start() {
    document.documentElement.classList.add('has-lang');
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-smm-lang]');
      if (b) { e.preventDefault(); e.stopPropagation(); if (menu) closeMenu(); else openMenu(b); return; }
      if (menu && !menu.contains(e.target)) closeMenu();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    new MutationObserver(function (list) {
      list.forEach(function (m) {
        if (m.type === 'childList') m.addedNodes.forEach(walk);
        else if (m.type === 'characterData') text(m.target);
        else if (m.attributeName === 'placeholder') attrs(m.target);
        else if (lang !== 'en' && !m.target.hasAttribute('data-en') && m.target.firstChild && m.target.firstChild.nodeType === 3) text(m.target.firstChild);
      });
      buttons();
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'data-en'] });
    apply();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
