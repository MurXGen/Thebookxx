// Per-book cost of goods (purchase price), keyed by book id.
//
// SENSITIVE — margin data. Kept OUT of the public catalogue (src/utils/book.js)
// so it never ships in the storefront bundle. Import this ONLY from admin/
// server code (e.g. the manage-orders analytics), never from customer-facing
// pages.
export const COST_BY_ID = {
  "bk-001": 90,
  "bk-002": 50,
  "bk-003": 80,
  "bk-004": 80,
  "bk-005": 80,
  "bk-006": 80,
  "bk-007": 80,
  "bk-008": 80,
  "bk-009": 80,
  "bk-010": 70,
  "bk-011": 80,
  "bk-012": 130,
  "bk-013": 140,
  "bk-014": 90,
  "bk-015": 80,
  "bk-016": 70,
  "bk-017": 80,
  "bk-018": 80,
  "bk-019": 80,
  "bk-020": 80,
  "bk-021": 70,
  "bk-022": 70,
  "bk-023": 80,
  "bk-024": 120,
  "bk-025": 70,
  "bk-027": 80,
  "bk-028": 70,
  "bk-029": 80,
  "bk-030": 50,
  "bk-031": 60,
  "bk-032": 60,
  "bk-033": 70,
  "bk-034": 70,
  "bk-035": 80,
  "bk-036": 90,
  "bk-037": 100,
  "bk-038": 100,
  "bk-039": 70,
  "bk-040": 70,
  "bk-041": 80,
  "bk-042": 90,
  "bk-043": 90,
  "bk-044": 70,
  "bk-045": 70,
  "bk-046": 80,
  "bk-047": 70,
  "bk-048": 70,
  "bk-049": 70,
  "bk-050": 90,
  "bk-051": 80,
  "bk-052": 90,
  "bk-053": 90,
  "bk-054": 90,
  "bk-055": 90,
  "bk-056": 90,
  "bk-057": 90,
  "bk-058": 80,
  "bk-059": 100,
  "bk-060": 100,
  "bk-061": 80,
  "bk-062": 140,
  "bk-063": 80,
  "bk-064": 90,
  "bk-065": 80,
  "bk-066": 80,
  "bk-067": 80,
  "bk-068": 80,
  "bk-069": 90,
  "bk-070": 260,
  "bk-071": 80,
  "bk-072": 80,
  "bk-073": 80,
  "bk-074": 300,
  "bk-075": 80,
  "bk-076": 80,
  "bk-077": 120,
  "bk-078": 90,
  "bk-079": 90,
  "bk-080": 70,
  "bk-081": 70,
  "bk-082": 200,
  "bk-083": 240,
  "bk-084": 80,
  "bk-085": 80,
  "bk-086": 60,
  "bk-087": 80,
  "bk-088": 70,
  "bk-089": 120,
  "bk-090": 60,
  "bk-091": 70,
  "bk-092": 120,
  "bk-093": 130,
  "bk-094": 90,
  "bk-095": 80,
  "bk-096": 90,
  "bk-097": 90,
  "bk-098": 70,
  "bk-099": 100,
  "bk-101": 90,
  "bk-102": 100,
  "bk-103": 100,
  "bk-104": 90,
  "bk-105": 90,
  "bk-106": 70,
  "bk-107": 350,
  "bk-108": 1400,
  "bk-109": 900,
  "bk-110": 450,
  "bk-111": 350,
  "bk-112": 350,
  "bk-113": 360,
  "bk-114": 400,
  "bk-115": 380,
  "bk-116": 1800,
  "bk-117": 1200,
  "bk-118": 380,
  "bk-119": 500,
  "bk-120": 100,
  "bk-121": 110,
  "bk-122": 110,
  "bk-123": 100,
  "bk-124": 80,
  "bk-125": 70,
  "bk-126": 80,
  "bk-127": 70,
  "bk-128": 80,
  "bk-129": 70,
  "bk-130": 80,
  "bk-131": 80,
  "bk-132": 110,
  "bk-133": 100,
  "bk-134": 120,
  "bk-135": 100,
  "bk-517": 120,
  "bk-137": 80,
  "bk-138": 80,
  "bk-139": 80,
  "bk-140": 70,
  "bk-141": 70,
  "bk-142": 70,
  "bk-143": 90,
  "bk-144": 100,
  "bk-145": 90,
  "bk-146": 90,
  "bk-147": 80,
  "bk-148": 70,
  "bk-150": 80,
  "bk-151": 80,
  "bk-152": 110,
  "bk-153": 100,
  "bk-154": 80,
  "bk-155": 70,
  "bk-156": 100,
  "bk-157": 80,
  "bk-158": 100,
  "bk-159": 110,
  "bk-160": 80,
  "bk-161": 70,
  "bk-162": 120,
  "bk-163": 70,
  "bk-164": 90,
  "bk-165": 110,
  "bk-166": 120,
  "bk-167": 70,
  "bk-168": 120,
  "bk-169": 60,
  "bk-170": 70,
  "bk-171": 80,
  "bk-173": 60,
  "bk-174": 70,
  "bk-175": 60,
  "bk-176": 50,
  "bk-177": 50,
  "bk-178": 50,
  "bk-179": 50,
  "bk-180": 50,
  "bk-181": 50,
  "bk-182": 60,
  "bk-183": 70,
  "bk-184": 60,
  "bk-185": 60,
  "bk-186": 70,
  "bk-187": 60,
  "bk-188": 60,
  "bk-189": 60,
  "bk-190": 60,
  "bk-191": 70,
  "bk-192": 70,
  "bk-193": 70,
  "bk-194": 70,
  "bk-195": 70,
  "bk-196": 70,
  "bk-197": 70,
  "bk-198": 70,
  "bk-199": 70,
  "bk-200": 70,
  "bk-201": 249,
  "bk-202": 70,
  "bk-203": 70,
  "bk-204": 70,
  "bk-205": 70,
  "bk-206": 70,
  "bk-207": 70,
  "bk-208": 70,
  "bk-209": 70,
  "bk-210": 70,
  "bk-211": 70,
  "bk-212": 70,
  "bk-213": 80,
  "bk-214": 80,
  "bk-215": 110,
  "bk-216": 120,
  "bk-217": 90,
  "bk-218": 80,
  "bk-219": 110,
  "bk-220": 150,
  "bk-221": 100,
  "bk-222": 110,
  "bk-223": 80,
  "bk-224": 70,
  "bk-227": 70,
  "bk-228": 80,
  "bk-229": 70,
  "bk-230": 110,
  "bk-231": 90,
  "bk-232": 80,
  "bk-233": 80,
  "bk-234": 130,
  "bk-235": 120,
  "bk-236": 120,
  "bk-237": 100,
  "bk-238": 110,
  "bk-239": 120,
  "bk-240": 290,
  "bk-241": 100,
  "bk-242": 100,
  "bk-244": 50,
  "bk-245": 60,
  "bk-246": 70,
  "bk-247": 60,
  "bk-248": 80,
  "bk-249": 80,
  "bk-250": 80,
  "bk-251": 80,
  "bk-252": 70,
  "bk-253": 60,
  "bk-254": 80,
  "bk-255": 90,
  "bk-257": 70,
  "bk-258": 80,
  "bk-259": 90,
  "bk-260": 70,
  "bk-261": 80,
  "bk-262": 90,
  "bk-263": 90,
  "bk-264": 80,
  "bk-265": 90,
  "bk-266": 80,
  "bk-267": 120,
  "bk-268": 120,
  "bk-269": 80,
  "bk-270": 110,
  "bk-271": 90,
  "bk-272": 80,
  "bk-273": 70,
  "bk-274": 60,
  "bk-275": 120,
  "bk-276": 70,
  "bk-277": 70,
  "bk-278": 70,
  "bk-279": 70,
  "bk-280": 70,
  "bk-281": 70,
  "bk-282": 70,
  "bk-283": 70,
  "bk-284": 70,
  "bk-285": 70,
  "bk-286": 70,
  "bk-287": 70,
  "bk-288": 70,
  "bk-289": 70,
  "bk-290": 70,
  "bk-291": 70,
  "bk-292": 70,
  "bk-293": 70,
  "bk-294": 70,
  "bk-295": 70,
  "bk-296": 70,
  "bk-297": 70,
  "bk-298": 60,
  "bk-299": 80,
  "bk-300": 100,
  "bk-301": 70,
  "bk-302": 70,
  "bk-303": 70,
  "bk-304": 110,
  "bk-305": 110,
  "bk-306": 80,
  "bk-307": 70,
  "bk-308": 100,
  "bk-309": 120,
  "bk-311": 160,
  "bk-312": 260,
  "bk-313": 80,
  "bk-314": 180,
  "bk-315": 120,
  "bk-316": 120,
  "bk-318": 120,
  "bk-320": 80,
  "bk-322": 110,
  "bk-323": 110,
  "bk-325": 80,
  "bk-326": 120,
  "bk-327": 120,
  "bk-328": 70,
  "bk-329": 70,
  "bk-331": 110,
  "bk-333": 110,
  "bk-334": 70,
  "bk-336": 130,
  "bk-337": 120,
  "bk-338": 120,
  "bk-339": 200,
  "bk-341": 200,
  "bk-342": 200,
  "bk-343": 200,
  "bk-344": 200,
  "bk-345": 120,
  "bk-346": 90,
  "bk-347": 110,
  "bk-348": 70,
  "bk-349": 110,
  "bk-350": 90,
  "bk-351": 600,
  "bk-352": 110,
  "bk-353": 110,
  "bk-354": 80,
  "bk-355": 80,
  "bk-357": 200,
  "bk-362": 120,
  "bk-365": 100,
  "bk-366": 70,
  "bk-367": 120,
  "bk-368": 90,
  "bk-369": 90,
  "bk-370": 100,
  "bk-372": 100,
  "bk-375": 100,
  "bk-376": 100,
  "bk-378": 120,
  "bk-379": 120,
  "bk-380": 90,
  "bk-382": 70,
  "bk-383": 80,
  "bk-384": 120,
  "bk-385": 900,
  "bk-386": 80,
  "bk-387": 80,
  "bk-388": 60,
  "bk-389": 110,
  "bk-390": 110,
  "bk-391": 80,
  "bk-392": 80,
  "bk-393": 110,
  "bk-394": 110,
  "bk-396": 90,
  "bk-397": 110,
  "bk-398": 110,
  "bk-399": 210,
  "bk-400": 80,
  "bk-402": 100,
  "bk-403": 90,
  "bk-404": 11,
  "bk-405": 100,
  "bk-407": 110,
  "bk-408": 360,
  "bk-410": 90,
  "bk-411": 90,
  "bk-412": 130,
  "bk-413": 130,
  "bk-414": 180,
  "bk-415": 190,
  "bk-417": 80,
  "bk-420": 110,
  "bk-421": 110,
  "bk-422": 80,
  "bk-426": 110,
  "bk-428": 120,
  "bk-429": 210,
  "bk-430": 200,
  "bk-431": 200,
  "bk-434": 100,
  "bk-435": 190,
  "bk-436": 90,
  "bk-437": 80,
  "bk-438": 70,
  "bk-440": 80,
  "bk-442": 600,
  "bk-444": 100,
  "bk-445": 120,
  "bk-447": 150,
  "bk-450": 110,
  "bk-451": 80,
  "bk-452": 150,
  "bk-453": 120,
  "bk-454": 160,
  "bk-456": 90,
  "bk-457": 90,
  "bk-458": 110,
  "bk-459": 110,
  "bk-460": 200,
  "bk-461": 90,
  "bk-463": 110,
  "bk-464": 110,
  "bk-466": 150,
  "bk-467": 150,
  "bk-468": 150,
  "bk-470": 500,
  "bk-471": 300,
  "bk-472": 190,
  "bk-474": 110,
  "bk-475": 100,
  "bk-477": 190,
  "bk-478": 110,
  "bk-479": 110,
  "bk-480": 120,
  "bk-481": 120,
  "bk-482": 3000,
  "bk-484": 190,
  "bk-485": 100,
  "bk-487": 90,
  "bk-488": 100,
  "bk-489": 150,
  "bk-490": 90,
  "bk-492": 60,
  "bk-493": 120,
  "bk-494": 100,
  "bk-496": 200,
  "bk-498": 80,
  "bk-499": 140,
  "bk-500": 90,
  "bk-501": 90,
  "bk-502": 100,
  "bk-505": 120,
  "bk-507": 70,
  "bk-508": 110,
  "bk-509": 90,
  "bk-511": 90,
  "bk-512": 90,
  "bk-513": 90,
  "bk-514": 90,
  "bk-515": 110,
  "bk-516": 110,
  "bk-518": 90,
  "bk-519": 80,
  "bk-521": 70,
  "bk-522": 70,
  "bk-523": 90,
  "bk-524": 80,
  "bk-525": 80,
  "bk-526": 70,
  "bk-527": 70,
  "bk-528": 110,
  "bk-529": 70,
  "bk-530": 70,
  "bk-531": 70,
  "bk-532": 70,
  "bk-533": 70,
  "bk-534": 70,
  "bk-535": 70,
  "bk-536": 70,
  "bk-537": 70,
  "bk-538": 80,
  "bk-539": 70,
  "bk-540": 80,
  "bk-541": 80,
  "bk-542": 140,
  "bk-543": 140,
  "bk-544": 70,
  "bk-545": 80,
  "bk-546": 80,
  "bk-547": 90,
  "bk-548": 90,
  "bk-549": 80,
  "bk-550": 90,
  "bk-551": 80,
  "bk-552": 90,
  "bk-553": 80,
  "bk-554": 80,
  "bk-555": 80,
  "bk-556": 80,
  "bk-557": 100,
  "bk-558": 100,
  "bk-559": 100,
  "bk-560": 90,
  "bk-561": 100,
  "bk-562": 100,
  "bk-563": 90,
  "bk-564": 100,
  "bk-565": 120,
  "bk-566": 120,
  "bk-567": 200,
  "bk-568": 110,
  "bk-569": 90,
  "bk-570": 120,
  "bk-571": 100,
  "bk-572": 100,
  "bk-573": 80,
  "bk-574": 80,
  "bk-575": 80,
  "bk-576": 110,
  "bk-577": 90,
  "bk-578": 110,
  "bk-579": 110,
  "bk-580": 80,
  "bk-581": 200,
  "bk-582": 110,
  "bk-583": 90,
  "bk-584": 80,
  "bk-585": 90,
  "bk-586": 90,
  "bk-587": 90,
  "bk-588": 80,
  "bk-589": 80,
  "bk-590": 80,
  "bk-591": 90,
  "bk-592": 90,
  "bk-593": 90,
  "bk-594": 90,
  "bk-595": 80,
  "bk-596": 110,
  "bk-597": 80,
  "bk-598": 90,
  "bk-599": 90,
  "bk-600": 70,
  "bk-601": 60,
  "bk-602": 80,
  "bk-603": 80,
  "bk-604": 80,
  "bk-605": 80,
  "bk-606": 80,
  "bk-607": 80,
  "bk-608": 80,
  "bk-609": 110,
  "bk-610": 50,
  "bk-611": 90,
  "bk-612": 90,
  "bk-613": 80,
  "bk-614": 500,
  "bk-615": 80,
  "bk-616": 80,
  "bk-617": 80,
  "bk-618": 100,
  "bk-619": 100,
  "bk-620": 100,
  "bk-621": 100,
  "bk-622": 100,
  "bk-623": 250,
  "bk-624": 250,
  "bk-625": 250,
  "bk-626": 120,
  "bk-627": 130,
  "bk-628": 130,
  "bk-629": 130,
  "bk-630": 130,
  "bk-631": 600,
  "bk-632": 80,
  "bk-633": 90,
  "bk-634": 100,
  "bk-635": 340,
  "bk-636": 90,
  "bk-637": 90,
  "bk-638": 90,
  "bk-639": 350,
  "bk-640": 120,
  "bk-641": 120,
  "bk-642": 120,
  "bk-643": 90,
  "bk-644": 100,
  "bk-645": 110,
  "bk-646": 120,
  "bk-647": 120,
  "bk-648": 90,
  "bk-649": 110,
  "bk-650": 120,
  "bk-651": 100,
  "bk-652": 80,
  "bk-653": 80,
  "bk-654": 100,
  "bk-655": 90,
  "bk-656": 140,
  "bk-657": 135,
  "bk-658": 70,
  "bk-659": 75,
  "bk-660": 130,
  "bk-661": 65,
  "bk-662": 70,
  "bk-663": 130,
  "bk-664": 150,
  "bk-665": 110,
  "bk-666": 130,
  "bk-667": 130,
  "bk-668": 130,
  "bk-669": 120,
  "bk-670": 100,
  "bk-671": 100,
  "bk-672": 130,
  "bk-673": 240,
  "bk-674": 150,
  "bk-675": 140,
  "bk-676": 100,
  // ── Recently added titles ──
  "bk-677": 100, // Powerful
  "bk-678": 100, // Fearful
  "bk-679": 360, // Powerless Saga 4-book set (was 5; cost unchanged — confirm)
  "bk-680": 90, // My Husband's Wife
  "bk-681": 120, // The Brothers Karamazov
  "bk-682": 110, // The Idiot
  "bk-683": 300, // Dostoevsky Set of 3
  "bk-684": 90, // Musafir Cafe
  "bk-685": 90, // October Junction
  "bk-686": 90, // Banaras Talkies
  "bk-687": 90, // UP 65
  "bk-688": 90, // Ibne Batuta Ka Joota
  "bk-689": 90, // Chaurasi
  "bk-690": 100, // Think Faster, Talk Smarter
  "bk-691": 799, // Windy City Series (5 book series)
  "bk-692": 80, // Gunahon Ka Devta (गुनाहों का देवता)
  "bk-693": 60, // The Art of Persuasion
  "bk-694": 200,
  "bk-695": 100,
  "bk-696": 170, // Dog Man
  "bk-697": 170, // Dog Man Unleashed
  "bk-698": 170, // Dog Man: A Tale of Two Kitties
  "bk-699": 170, // Dog Man and Cat Kid
  "bk-700": 170, // Dog Man: Lord of the Fleas
  "bk-701": 170, // Dog Man: Brawl of the Wild
  "bk-702": 170, // Dog Man: For Whom the Ball Rolls
  "bk-703": 170, // Dog Man: Fetch-22
  "bk-704": 170, // Dog Man: Grime and Punishment
  "bk-705": 170, // Dog Man: Mothering Heights
  "bk-706": 170, // Dog Man: Twenty Thousand Fleas Under the Sea
  "bk-707": 170, // Dog Man: The Scarlet Shedder
  "bk-708": 170, // Dog Man: Big Jim Begins
  "bk-709": 170, // Dog Man: Big Jim Believes
  "bk-710": 170, // Dog Man: A Sprinkle in Time
  "bk-711": 2450, // Think Faster, Talk Smarter
  "bk-712": 140, // 12 Years: My Messed-Up Love Story
  "bk-742": 110, // Happy Place — Emily Henry
  "bk-743": 110, // Funny Story — Emily Henry
  "bk-744": 90, // Fake Skating
  "bk-745": 80, // The Dinner Party — Freida McFadden
  "bk-746": 80, // U n Me... It's Complicated — Aditya Nighhot
  "bk-747": 90, // Lights Out — Navessa Allen
  "bk-748": 90, // Caught Up — Navessa Allen
  "bk-749": 90, // Game On — Navessa Allen
  "bk-750": 270, // Into Darkness Trilogy combo (3 × 90)
  "bk-751": 90, // Guide to Technical Analysis & Candlesticks — Ravi Patel
  // ── Box sets & singles (Oct 2026) ──
  "bk-713": 280, // The Housemaid Series (3-book set)
  "bk-714": 100, // The Girl in the Glass Case
  "bk-715": 120, // Not Quite Dead Yet
  "bk-716": 700, // Sudha Murty Collection (12-book set)
  "bk-717": 900, // Diary of a Wimpy Kid (15-book set)
  "bk-718": 70, // Geronimo Stilton #1 — Lost Treasure of the Emerald Eye
  "bk-723": 70, // Geronimo Stilton #2 — The Curse of the Cheese Pyramid
  "bk-724": 70, // Geronimo Stilton #3 — Cat and Mouse in a Haunted House
  "bk-725": 70, // Geronimo Stilton #4 — I'm Too Fond of My Fur!
  "bk-726": 70, // Geronimo Stilton #5 — Four Mice Deep in the Jungle
  "bk-727": 70, // Geronimo Stilton #6 — Paws Off, Cheddarface!
  "bk-728": 70, // Geronimo Stilton #7 — Red Pizzas for a Blue Count
  "bk-729": 70, // Geronimo Stilton #8 — Attack of the Bandit Cats
  "bk-730": 70, // Geronimo Stilton #9 — A Fabumouse Vacation for Geronimo
  "bk-731": 70, // Geronimo Stilton #10 — All Because of a Cup of Coffee
  "bk-732": 70, // Geronimo Stilton #11 — It's Halloween, You 'Fraidy Mouse!
  "bk-733": 70, // Geronimo Stilton #12 — Merry Christmas, Geronimo!
  "bk-734": 70, // Geronimo Stilton #13 — The Phantom of the Subway
  "bk-735": 70, // Geronimo Stilton #14 — The Temple of the Ruby of Fire
  "bk-736": 70, // Geronimo Stilton #15 — The Mona Mousa Code
  "bk-737": 70, // Geronimo Stilton #16 — A Cheese-Colored Camper
  "bk-738": 70, // Geronimo Stilton #17 — Watch Your Whiskers, Stilton!
  "bk-739": 70, // Geronimo Stilton #18 — Shipwreck on the Pirate Islands
  "bk-740": 70, // Geronimo Stilton #19 — My Name Is Stilton, Geronimo Stilton
  "bk-741": 70, // Geronimo Stilton #20 — Surf's Up, Geronimo!
  "bk-719": 1400, // Geronimo Stilton Collection (20-book set) — 20 × 70
  "bk-720": 2800, // The Adventures of Tintin (collector's box set)
  "bk-721": 700, // Solo Leveling Box Set (vol 1–10)
  "bk-722": 1699, // Demon Slayer Complete Box Set (vol 1–23)
  "bk-752": 70, // Stop Letting Everything Affect You
  "bk-753": 3000, // Asterix Complete Collection (40-Book Set)
  "bk-754": 140, // Asterix #1: Asterix the Gaul
  "bk-755": 140, // Asterix #2: Asterix and the Golden Sickle
  "bk-756": 140, // Asterix #3: Asterix and the Goths
  "bk-757": 140, // Asterix #4: Asterix the Gladiator
  "bk-758": 140, // Asterix #5: Asterix and the Banquet
  "bk-759": 140, // Asterix #6: Asterix and Cleopatra
  "bk-760": 140, // Asterix #7: Asterix and the Big Fight
  "bk-761": 140, // Asterix #8: Asterix in Britain
  "bk-762": 140, // Asterix #9: Asterix and the Normans
  "bk-763": 140, // Asterix #10: Asterix the Legionary
  "bk-764": 140, // Asterix #11: Asterix and the Chieftain's Shield
  "bk-765": 140, // Asterix #12: Asterix at the Olympic Games
  "bk-766": 140, // Asterix #13: Asterix and the Cauldron
  "bk-767": 140, // Asterix #14: Asterix in Spain
  "bk-768": 140, // Asterix #15: Asterix and the Roman Agent
  "bk-769": 140, // Asterix #16: Asterix in Switzerland
  "bk-770": 140, // Asterix #17: Asterix and the Mansions of the Gods
  "bk-771": 140, // Asterix #18: Asterix and the Laurel Wreath
  "bk-772": 140, // Asterix #19: Asterix and the Soothsayer
  "bk-773": 140, // Asterix #20: Asterix in Corsica
  "bk-774": 140, // Asterix #21: Asterix and Caesar's Gift
  "bk-775": 140, // Asterix #22: Asterix and the Great Crossing
  "bk-776": 140, // Asterix #23: Obelix and Co.
  "bk-777": 140, // Asterix #24: Asterix in Belgium
  "bk-778": 140, // Asterix #25: Asterix and the Great Divide
  "bk-779": 140, // Asterix #26: Asterix and the Black Gold
  "bk-780": 140, // Asterix #27: Asterix and Son
  "bk-781": 140, // Asterix #28: Asterix and the Magic Carpet
  "bk-782": 140, // Asterix #29: Asterix and the Secret Weapon
  "bk-783": 140, // Asterix #30: Asterix and Obelix All at Sea
  "bk-784": 140, // Asterix #31: Asterix and the Actress
  "bk-785": 140, // Asterix #32: Asterix and the Class Act
  "bk-786": 140, // Asterix #33: Asterix and the Falling Sky
  "bk-787": 140, // Asterix #34: Asterix and Obelix's Birthday: The Golden Book
  "bk-788": 140, // Asterix #35: Asterix and the Picts
  "bk-789": 140, // Asterix #36: Asterix and the Missing Scroll
  "bk-790": 140, // Asterix #37: Asterix and the Chariot Race
  "bk-791": 140, // Asterix #38: Asterix and the Chieftain's Daughter
  "bk-792": 140, // Asterix #39: Asterix and the Griffin
  "bk-793": 140, // Asterix #40: Asterix and the White Iris
  "bk-794": 70, // The Creative Act: A Way of Being
  "bk-795": 90, // Jaun Elia: Ek Ajab Ghazab Shayar (जौन एलिया: एक अजब ग़ज़ब शायर)
  "bk-796": 80, // Strange Pictures
  "bk-797": 80, // Strange Buildings
  "bk-798": 80, // Strange Houses
  "bk-799": 240, // Strange Pictures, Strange Buildings & Strange Houses Combo (Uketsu 3-Book Set)
  "bk-800": 120, // Trust Fall
  "bk-801": 110, // Hidden Pictures
  "bk-802": 150, // Protocols: An Operating Manual for the Human Body
  "bk-803": 90, // Not Safe for Work
  "bk-804": 110, // To All the Men I've Killed Before
  "bk-805": 80, // You Left Me on Read
  "bk-806": 120, // Red Rising
  "bk-807": 70, // Wise and Otherwise: A Salute to Life (₹1 price drop)
  "bk-808": 60, // Three Thousand Stitches (₹1 price drop)
  "bk-809": 60, // The Day I Stopped Drinking Milk (₹1 price drop)
  "bk-810": 60, // The Old Man and His God (₹1 price drop)
  "bk-811": 60, // Something Happened on the Way to Heaven (₹1 price drop)
  "bk-812": 70, // Here, There and Everywhere (₹1 price drop)
  "bk-813": 70, // Common Yet Uncommon (₹1 price drop)
  "bk-814": 70, // Dollar Bahu (₹1 price drop)
  "bk-815": 70, // Mahashweta (₹1 price drop)
  "bk-816": 70, // Gently Falls the Bakula (₹1 price drop)
  "bk-817": 70, // House of Cards (₹1 price drop)
  "bk-818": 70, // The Mother I Never Knew (₹1 price drop)
  "bk-819": 70, // Grandma's Bag of Stories (₹1 price drop)
  "bk-820": 70, // Grandparents' Bag of Stories (₹1 price drop)
  "bk-821": 70, // The Magic of the Lost Temple (₹1 price drop)
  "bk-822": 70, // How I Taught My Grandmother to Read (₹1 price drop)
  "bk-823": 70, // The Bird with Golden Wings (₹1 price drop)
  "bk-824": 70, // The Magic Drum (₹1 price drop)
  "bk-825": 70, // How the Earth Got Its Beauty (₹1 price drop)
  "bk-826": 70, // How the Sea Became Salty (₹1 price drop)
  "bk-827": 70, // How the Onion Got Its Layers (₹1 price drop)
  "bk-828": 70, // How the Mango Got Its Magic (₹1 price drop)
  "bk-829": 70, // The Serpent's Revenge (₹1 price drop)
  "bk-830": 70, // The Upside-Down King (₹1 price drop)
  "bk-831": 70, // The Man from the Egg (₹1 price drop)
  "bk-832": 70, // The Sage with Two Horns (₹1 price drop)
  "bk-833": 90, // Magic of the Lost Temple (₹1 price drop)
  "bk-834": 70, // The Blue Umbrella (₹1 price drop)
  "bk-835": 220, // The Golden Road: How Ancient India Transformed the World
  "bk-836": 200, // The Satanic Verses
  "bk-837": 150, // The Goal: A Process of Ongoing Improvement (Third Edition)
  "bk-838": 60, // Why I Am an Atheist and Other Works
  "bk-839": 70, // Diary of a Wimpy Kid (₹1 price drop)
  "bk-840": 60, // Why I Am an Atheist and Other Works (₹1 price drop)
  "bk-841": 60, // The Art of War (₹1 price drop)
  "bk-842": 149, // Love, Mom (Iliana Xander)
  "bk-843": 130, // Dog Man by Dav Pilkey (Paperback)
  "bk-844": 130, // Dog Man Unleashed by Dav Pilkey (Paperback)
  "bk-845": 130, // Dog Man: A Tale of Two Kitties by Dav Pilkey (Paperback)
  "bk-846": 130, // Dog Man and Cat Kid by Dav Pilkey (Paperback)
  "bk-847": 130, // Dog Man: Lord of the Fleas by Dav Pilkey (Paperback)
  "bk-848": 130, // Dog Man: Brawl of the Wild by Dav Pilkey (Paperback)
  "bk-849": 130, // Dog Man: For Whom the Ball Rolls by Dav Pilkey (Paperback)
  "bk-850": 130, // Dog Man: Fetch-22 by Dav Pilkey (Paperback)
  "bk-851": 130, // Dog Man: Grime and Punishment by Dav Pilkey (Paperback)
  "bk-852": 130, // Dog Man: Mothering Heights by Dav Pilkey (Paperback)
  "bk-853": 390, // Dog Man Paperback Set (Books 1–3) by Dav Pilkey
};

export const getBookCost = (id) => COST_BY_ID[id] || 0;
