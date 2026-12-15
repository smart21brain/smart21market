/* English / Kiswahili. Works at the text level so every page, toast and drawer is covered without touching the templates.
   To fix or add a translation, edit the SW table below (English text on the left, Kiswahili on the right).
   Product names and descriptions stay in the language you wrote them in. */
(function () {
  'use strict';
  var N = window.NDIO;
  var SW = {
    // header / nav
    'Home': 'Nyumbani', 'Shop': 'Duka', 'Categories': 'Kategoria', 'Flash Deals': 'Ofa za Haraka', 'New Arrivals': 'Bidhaa Mpya', 'Brands': 'Chapa', 'Wishlist': 'Orodha ya Matamanio', 'My orders': 'Oda zangu', 'Account': 'Akaunti', 'Search': 'Tafuta', 'Cart': 'Kikapu',
    'Skip to content': 'Ruka hadi maudhui', 'Menu': 'Menyu', 'Open cart': 'Fungua kikapu',
    'Search products, brands, categories…': 'Tafuta bidhaa, chapa, kategoria…', 'Search products…': 'Tafuta bidhaa…', 'Search products': 'Tafuta bidhaa',
    // hero / home
    'THE FUTURE OF SHOPPING.': 'MUSTAKABALI WA KUNUNUA.', 'Everything you need. One extraordinary marketplace.': 'Kila unachohitaji. Soko moja la kipekee.',
    'EXPLORE PRODUCTS →': 'TAZAMA BIDHAA →', 'DISCOVER DEALS': 'GUNDUA OFA', 'Products': 'Bidhaa', 'Delivery': 'Usafirishaji', 'Fast': 'Haraka',
    'Fast delivery': 'Usafirishaji wa haraka', 'Across Tanzania': 'Kote Tanzania', 'Safe ordering': 'Oda salama', 'Confirm on WhatsApp': 'Thibitisha kwa WhatsApp', 'Real support': 'Msaada wa kweli', 'We are here to help': 'Tuko hapa kukusaidia', 'Flash deals': 'Ofa za haraka', 'New offers every week': 'Ofa mpya kila wiki',
    'Shop by category': 'Nunua kwa kategoria', 'Everything you need, in one place': 'Kila unachohitaji, mahali pamoja', 'Trending now': 'Zinazovuma sasa', 'What everyone is looking at': 'Wanachotazama watu wote',
    'Flash sales': 'Ofa za haraka', 'Limited time': 'Muda mfupi', 'Grab them before the clock runs out.': 'Zipate kabla muda haujaisha.', 'Next deal ends in': 'Ofa inayofuata inaisha baada ya',
    'Best sellers': 'Zinazouzwa zaidi', 'Loved by our customers': 'Wateja wetu wanazipenda', 'New arrivals': 'Bidhaa mpya', 'Fresh from our sellers': 'Mpya kutoka kwa wauzaji wetu', 'Featured brands': 'Chapa maarufu',
    'Recommended for you': 'Tunakupendekezea', 'Top rated by shoppers': 'Zilizopimwa juu na wateja', 'View all →': 'Tazama zote →', 'Select options': 'Chagua chaguo', 'Add to Cart': 'Weka kwenye Kikapu', 'Sold out': 'Imeisha', 'Sample': 'Mfano',
    // shop
    'All categories': 'Kategoria zote', 'Filters': 'Vichujio', 'Sort products': 'Panga bidhaa', 'Popularity': 'Umaarufu', 'Newest': 'Mpya zaidi', 'Price: low to high': 'Bei: ndogo hadi kubwa', 'Price: high to low': 'Bei: kubwa hadi ndogo', 'Top rated': 'Zilizopimwa juu',
    'Availability & deals': 'Upatikanaji na ofa', 'In stock only': 'Zilizopo tu', 'On sale': 'Zenye punguzo', 'Minimum rating': 'Ukadiriaji wa chini', 'Any': 'Yoyote', 'Brand': 'Chapa', 'Price range': 'Kiwango cha bei', 'Size': 'Ukubwa', 'Colour': 'Rangi',
    'Clear all': 'Futa zote', 'No products found': 'Hakuna bidhaa zilizopatikana', 'Try adjusting your filters or searching for something else.': 'Jaribu kubadilisha vichujio au tafuta kitu kingine.', 'Reset filters': 'Weka upya vichujio', 'Previous': 'Iliyopita', 'Next': 'Inayofuata', 'Show results': 'Onyesha matokeo',
    'Minimum price': 'Bei ya chini', 'Maximum price': 'Bei ya juu', 'Homepage': 'Ukurasa wa mwanzo',
    // product page
    'Description': 'Maelezo', 'Specifications': 'Vipimo', 'No specifications provided.': 'Hakuna vipimo vilivyotolewa.', 'You may also like': 'Unaweza pia kupenda', 'BUY NOW': 'NUNUA SASA', 'Select options ': 'Chagua chaguo', 'Out of stock': 'Imeisha',
    'Flash sale ends in': 'Ofa inaisha baada ya', 'Decrease quantity': 'Punguza idadi', 'Increase quantity': 'Ongeza idadi', 'Previous image': 'Picha iliyopita', 'Next image': 'Picha inayofuata', 'Toggle wishlist': 'Weka kwenye orodha ya matamanio',
    'Fees by region': 'Ada kulingana na mkoa', 'Confirmed on WhatsApp': 'Inathibitishwa kwa WhatsApp', 'Ask us anything': 'Tuulize chochote', 'No reviews yet.': 'Bado hakuna maoni.', 'Home/': 'Nyumbani/',
    'Sample product — demonstration data, not a real item for sale.': 'Bidhaa ya mfano — data ya maonyesho, si bidhaa halisi ya kuuza.',
    // cart / checkout
    'Your cart': 'Kikapu chako', 'Your cart is empty': 'Kikapu chako ni tupu', 'Discover something extraordinary.': 'Gundua kitu cha kipekee.', 'Explore products': 'Tazama bidhaa', 'Looks like you haven\'t added anything yet.': 'Inaonekana bado hujaongeza kitu chochote.', 'Start shopping': 'Anza kununua',
    'Shopping cart': 'Kikapu cha manunuzi', 'Order summary': 'Muhtasari wa oda', 'Subtotal': 'Jumla ndogo', 'Total': 'Jumla', 'Estimated total': 'Jumla inayokadiriwa', 'Free': 'Bure', 'Calculated at checkout': 'Inakokotolewa wakati wa malipo', 'Delivery calculated at checkout.': 'Usafirishaji unakokotolewa wakati wa malipo.',
    'Proceed to checkout →': 'Endelea kwenye malipo →', 'Continue shopping': 'Endelea kununua', 'View full cart': 'Tazama kikapu chote', 'Promo code': 'Msimbo wa punguzo', 'Apply': 'Tumia', 'Remove promo code': 'Ondoa msimbo wa punguzo', 'Invalid promo code': 'Msimbo wa punguzo si sahihi',
    'Nothing to check out': 'Hakuna cha kulipia', 'Browse products': 'Angalia bidhaa', 'Streamlined checkout': 'Malipo rahisi', 'Cart ': 'Kikapu', 'Shipping': 'Usafirishaji', 'Payment': 'Malipo', 'Confirm': 'Thibitisha',
    'Customer information & delivery address': 'Taarifa za mteja na anwani ya usafirishaji', 'Full name': 'Jina kamili', 'Phone / WhatsApp': 'Simu / WhatsApp', 'Email (optional)': 'Barua pepe (si lazima)', 'Street address / landmark': 'Anwani / alama ya eneo', 'City / town': 'Jiji / mji', 'Region': 'Mkoa',
    'Delivery method': 'Njia ya usafirishaji', 'Standard delivery': 'Usafirishaji wa kawaida', 'Express delivery': 'Usafirishaji wa haraka', 'Store pickup (free)': 'Kuchukua dukani (bure)', 'Store pickup': 'Kuchukua dukani', 'Order notes (optional)': 'Maelezo ya oda (si lazima)',
    'Continue to payment →': 'Endelea kwenye malipo →', '← Cart': '← Kikapu', '← Shipping': '← Usafirishaji', '← Back': '← Rudi', 'Review order →': 'Kagua oda →', 'Payment method': 'Njia ya malipo', 'Mobile money': 'Pesa ya simu', 'Bank': 'Benki', 'Cash': 'Pesa taslimu', 'Online': 'Mtandaoni',
    'Review & confirm': 'Kagua na thibitisha', 'Deliver to': 'Peleka kwa', 'Payment & delivery': 'Malipo na usafirishaji', 'Edit': 'Hariri', 'Cash on delivery': 'Lipa unapopokea', 'Bank transfer': 'Uhamisho wa benki', 'Pay online (card / mobile money)': 'Lipa mtandaoni (kadi / pesa ya simu)',
    'Enter your full name.': 'Weka jina lako kamili.', 'Enter a valid phone number.': 'Weka namba sahihi ya simu.', 'Enter a valid email or leave it blank.': 'Weka barua pepe sahihi au iache wazi.', 'Enter your street address or landmark.': 'Weka anwani au alama ya eneo lako.', 'Enter your city or town.': 'Weka jiji au mji wako.',
    'Please choose your options': 'Tafadhali chagua chaguo zako', 'Sorry, this item is out of stock': 'Samahani, bidhaa hii imeisha', 'Added to wishlist': 'Imewekwa kwenye orodha ya matamanio', 'Removed from wishlist': 'Imeondolewa kwenye orodha ya matamanio', 'Thanks for subscribing!': 'Asante kwa kujiunga!',
    // order
    'Order saved': 'Oda imehifadhiwa', 'Send order on WhatsApp': 'Tuma oda kupitia WhatsApp', 'Items': 'Bidhaa', 'Discount': 'Punguzo', 'Continue shopping ': 'Endelea kununua', 'Order not found on this device': 'Oda haipo kwenye kifaa hiki', 'Awaiting confirmation': 'Inasubiri uthibitisho',
    'No orders yet': 'Bado hakuna oda', 'When you place an order it will show up here.': 'Ukiweka oda itaonekana hapa.', 'Your wishlist is empty': 'Orodha yako ya matamanio ni tupu', 'Tap the heart on any product to save it here.': 'Gusa moyo kwenye bidhaa yoyote ili kuihifadhi hapa.', 'Discover products': 'Gundua bidhaa',
    'Back to home': 'Rudi nyumbani', 'Page not found': 'Ukurasa haupatikani', 'Product not found': 'Bidhaa haipatikani', 'It may have been removed or never existed.': 'Huenda iliondolewa au haikuwepo.',
    // help
    'Help centre': 'Kituo cha msaada', 'How does delivery work?': 'Usafirishaji unafanyaje kazi?', 'How do I pay?': 'Nalipaje?', 'Returns and refunds': 'Kurejesha na kurudishiwa pesa', 'Contact us': 'Wasiliane nasi',
    'Delivery fees depend on your region and the delivery method you pick at checkout. Large orders ship free with standard delivery. We contact you on WhatsApp with your delivery update.': 'Ada za usafirishaji hutegemea mkoa wako na njia ya usafirishaji unayochagua. Oda kubwa husafirishwa bure kwa usafirishaji wa kawaida. Tunakutumia taarifa za usafirishaji kupitia WhatsApp.',
    'Contact us on WhatsApp with your order number within 7 days of delivery and we will help.': 'Wasiliana nasi kupitia WhatsApp ukiwa na namba ya oda yako ndani ya siku 7 baada ya kupokea bidhaa na tutakusaidia.',
    // footer
    'Join the future of shopping': 'Jiunge na mustakabali wa kununua', 'Exclusive deals and new arrivals, straight to your inbox.': 'Ofa maalum na bidhaa mpya moja kwa moja kwenye barua pepe yako.', 'Your email address': 'Barua pepe yako', 'Email address': 'Barua pepe', 'Subscribe': 'Jiunge',
    'A premium marketplace. Starting in Tanzania, expanding across East Africa and, one day, the world.': 'Soko la hadhi ya juu. Tunaanzia Tanzania, tukipanuka Afrika Mashariki na siku moja dunia nzima.',
    'All products': 'Bidhaa zote', 'Support': 'Msaada', 'Returns & refunds': 'Kurejesha na marejesho', 'Company': 'Kampuni', 'Terms of service': 'Masharti ya huduma', 'Privacy policy': 'Sera ya faragha', 'Refund policy': 'Sera ya marejesho', 'All rights reserved.': 'Haki zote zimehifadhiwa.',
    // new features
    'Chat with us on WhatsApp': 'Ongea nasi kwenye WhatsApp', 'Ask about this product': 'Uliza kuhusu bidhaa hii', 'Share': 'Shiriki', 'Compare': 'Linganisha', 'Added to compare': 'Imeongezwa kwenye ulinganisho', 'Remove from compare': 'Ondoa kwenye ulinganisho', 'Compare products': 'Linganisha bidhaa',
    'Compare now': 'Linganisha sasa', 'Clear': 'Futa', 'Pick at least 2 products to compare.': 'Chagua bidhaa angalau 2 za kulinganisha.', 'You can compare up to 3 products.': 'Unaweza kulinganisha hadi bidhaa 3.', 'Price': 'Bei', 'Rating': 'Ukadiriaji', 'Availability': 'Upatikanaji', 'In stock': 'Ipo', 'Remove': 'Ondoa',
    'Recently viewed': 'Ulizotazama hivi karibuni', 'Frequently bought together': 'Zinazonunuliwa pamoja', 'Customers also bought': 'Wateja pia walinunua', 'Copy link': 'Nakili kiungo', 'Link copied': 'Kiungo kimenakiliwa', 'Install app': 'Sakinisha programu', 'Suggestions': 'Mapendekezo', 'No matches': 'Hakuna zinazolingana', 'Products ': 'Bidhaa', 'See all results for': 'Tazama matokeo yote ya',
    'Installment estimate': 'Makadirio ya malipo kwa awamu', 'Pay in installments': 'Lipa kwa awamu', 'Deposit': 'Amana', 'per month': 'kwa mwezi', 'months': 'miezi', 'Estimate only. Final plan is agreed with the store.': 'Makadirio tu. Mpango wa mwisho unakubaliwa na duka.', 'Ask about an installment plan': 'Uliza kuhusu mpango wa awamu',
    'Track your order': 'Fuatilia oda yako', 'Order number': 'Namba ya oda', 'Phone number used on the order': 'Namba ya simu iliyotumika kwenye oda', 'Track': 'Fuatilia', 'Order received': 'Oda imepokelewa', 'Confirmed': 'Imethibitishwa', 'Paid': 'Imelipwa', 'Packed': 'Imefungashwa', 'Shipped': 'Imesafirishwa', 'Delivered': 'Imewasilishwa', 'Cancelled': 'Imeghairiwa',
    'Write a review': 'Andika maoni', 'Your name': 'Jina lako', 'Title': 'Kichwa', 'Your review': 'Maoni yako', 'Add photos': 'Ongeza picha', 'Submit review': 'Tuma maoni', 'Verified buyer': 'Mnunuzi aliyethibitishwa', 'Thank you! Your review will appear after we check it.': 'Asante! Maoni yako yataonekana baada ya kukaguliwa.',
    'Pickup locations': 'Maeneo ya kuchukua', 'Pickup point': 'Eneo la kuchukua', 'Open in Maps': 'Fungua kwenye Ramani', 'Check delivery to your area': 'Angalia usafirishaji kwenye eneo lako', 'Choose your region': 'Chagua mkoa wako', 'Delivery fee': 'Ada ya usafirishaji', 'Estimated time': 'Muda unaokadiriwa', 'Free delivery over': 'Usafirishaji bure kwa oda zaidi ya',
    'Notify me when back in stock': 'Nijulishe ikirudi', 'Alert me if the price drops': 'Nijulishe bei ikishuka', 'Your phone or email': 'Simu au barua pepe yako', 'We will let you know.': 'Tutakujulisha.', 'Watching this price': 'Tunafuatilia bei hii',
    'Welcome! Here is a gift': 'Karibu! Hii ni zawadi', 'Get 10% off your first order': 'Pata punguzo la 10% kwenye oda yako ya kwanza', 'Copy code': 'Nakili msimbo', 'Code copied': 'Msimbo umenakiliwa', 'No thanks': 'Hapana asante', 'Invite friends': 'Alika marafiki', 'Your referral code': 'Msimbo wako wa rufaa', 'Share your code': 'Shiriki msimbo wako',
    'Sign in': 'Ingia', 'Create account': 'Fungua akaunti', 'Sign out': 'Toka', 'Password': 'Nenosiri', 'Saved addresses': 'Anwani zilizohifadhiwa', 'Use this address': 'Tumia anwani hii', 'Save current address': 'Hifadhi anwani ya sasa', 'My account': 'Akaunti yangu',
    'Pay now': 'Lipa sasa', 'Payment received': 'Malipo yamepokelewa', 'Payment pending': 'Malipo yanasubiriwa', 'Payment failed': 'Malipo yameshindwa', 'Checking payment…': 'Inakagua malipo…',
    'Language': 'Lugha',
  };
  var PATTERNS = [
    [/^Only (\d+) left!?$/, 'Zimebaki $1 tu!'], [/^In stock \((\d+) available\)$/, 'Ipo ($1 zinapatikana)'], [/^Page (\d+) of (\d+)$/, 'Ukurasa $1 wa $2'], [/^(\d+) products?$/, 'Bidhaa $1'], [/^(\d+)\+? Products$/, 'Bidhaa $1+'],
    [/^Ends in$/, 'Inaisha baada ya'], [/^(\d+) sold$/, 'Zimeuzwa $1'], [/^SKU (.+)$/, 'SKU $1'], [/^Save (.+)$/, 'Okoa $1'], [/^Size (.+)$/, 'Ukubwa $1'], [/^Reviews \((\d+)\)$/, 'Maoni ($1)'], [/^(\d+) reviews?$/, 'Maoni $1'],
    [/^Results for “(.+)”$/, 'Matokeo ya “$1”'], [/^Colour: (.+)$/, 'Rangi: $1'], [/^Checkout · (.+)$/, 'Lipa · $1'], [/^BUY NOW · (.+)$/, 'NUNUA SASA · $1'], [/^Place order · (.+)$/, 'Weka oda · $1'],
    [/^(.+) added to cart$/, '$1 imewekwa kwenye kikapu'], [/^Promo code (.+) applied$/, 'Msimbo $1 umetumika'], [/^(.+) applied$/, '$1 imetumika'], [/^Discount \((.+)\)$/, 'Punguzo ($1)'], [/^Only (\d+) left in stock$/, 'Zimebaki $1 tu'],
    [/^Spend at least (.+) to use (.+)$/, 'Tumia angalau $1 ili kutumia $2'], [/^Delivery (.+)$/, 'Usafirishaji $1'], [/^Free delivery$/, 'Usafirishaji bure'], [/^estimated (.+)$/, 'makadirio $1'],
    [/^Add (.+) more for free delivery$/, 'Ongeza $1 zaidi upate usafirishaji bure'], [/^You have free delivery!$/, 'Umepata usafirishaji bure!'], [/^Order (.+)$/, 'Oda $1'], [/^Compare \((\d)\)$/, 'Linganisha ($1)'],
    [/^Step (\d)$/, 'Hatua $1'], [/^(\d+) items?$/, 'Bidhaa $1'],
  ];
  var lang = 'en', orig = new WeakMap(), attrOrig = new WeakMap(), busy = false;
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  function trans(txt) {
    var m = txt.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2]; if (!core) return txt;
    var out = SW[core];
    if (out == null) { for (var i = 0; i < PATTERNS.length; i++) { if (PATTERNS[i][0].test(core)) { out = core.replace(PATTERNS[i][0], PATTERNS[i][1]); break; } } }
    if (out == null) { var amp = core.replace(/&amp;/g, '&'); if (SW[amp] != null) out = SW[amp]; }
    return out == null ? txt : m[1] + out + m[3];
  }
  function t(s) { return lang === 'sw' ? trans(s) : s; }
  function apply(root) {
    busy = true;
    try {
      var w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT, { acceptNode: function (n) { var p = n.parentNode; return p && /^(SCRIPT|STYLE|TEXTAREA|CODE)$/.test(p.nodeName) || (p && p.closest && p.closest('[data-notrans]')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), n, list = [];
      while ((n = w.nextNode())) list.push(n);
      list.forEach(function (n) {
        if (!orig.has(n)) orig.set(n, n.nodeValue); var o = orig.get(n);
        // the app may have changed the text since we stored it
        if (lang === 'sw') { if (n.nodeValue !== orig.get(n) && n.nodeValue !== trans(o)) { orig.set(n, n.nodeValue); o = n.nodeValue; } var v = trans(o); if (n.nodeValue !== v) n.nodeValue = v; }
        else if (n.nodeValue !== o) n.nodeValue = o;
      });
      var els = (root || document.body).querySelectorAll('[placeholder],[aria-label],[title],img[alt]');
      Array.prototype.forEach.call(els, function (el) {
        var rec = attrOrig.get(el); if (!rec) { rec = {}; attrOrig.set(el, rec); }
        ATTRS.forEach(function (a) { if (!el.hasAttribute(a)) return; if (!(a in rec)) rec[a] = el.getAttribute(a); var v = lang === 'sw' ? trans(rec[a]) : rec[a]; if (el.getAttribute(a) !== v) el.setAttribute(a, v); });
      });
    } finally { busy = false; }
  }
  var pending = 0;
  function schedule() { if (pending) return; pending = setTimeout(function () { pending = 0; if (lang === 'sw') apply(document.body); }, 30); }
  function setLang(l) {
    lang = l === 'sw' ? 'sw' : 'en'; N.store.set('s21_lang', lang); document.documentElement.lang = lang; apply(document.body); updateBtn();
  }
  function updateBtn() { var b = document.getElementById('lang-btn'); if (b) { b.textContent = lang === 'sw' ? 'EN' : 'SW'; b.setAttribute('aria-label', lang === 'sw' ? 'Switch to English' : 'Badili kuwa Kiswahili'); b.setAttribute('data-notrans', ''); } }
  N.t = t; N.lang = function () { return lang; }; N.i18n = { SW: SW, apply: apply, setLang: setLang };

  N.init(function () {
    var cfg = N.CFG.languages || { default: 'en', available: ['en'] };
    if (!cfg.available || cfg.available.indexOf('sw') < 0) return;
    var saved = N.store.get('s21_lang', null);
    var l = saved || ((navigator.language || '').toLowerCase().indexOf('sw') === 0 ? 'sw' : cfg.default || 'en');
    var host = document.querySelector('.header-actions');
    if (host && !document.getElementById('lang-btn')) { var b = document.createElement('button'); b.id = 'lang-btn'; b.className = 'icon-btn lang-btn'; b.type = 'button'; b.addEventListener('click', function () { setLang(lang === 'sw' ? 'en' : 'sw'); }); host.insertBefore(b, host.firstChild); }
    lang = l === 'sw' ? 'sw' : 'en'; document.documentElement.lang = lang; updateBtn();
    new MutationObserver(function () { if (!busy) schedule(); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    if (lang === 'sw') setTimeout(function () { apply(document.body); }, 0);
  });
})();
