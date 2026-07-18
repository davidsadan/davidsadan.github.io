/*
 * Base de aeroportos (curada) para autocomplete e cálculo de distância.
 * Formato: [IATA, Cidade, País, Latitude, Longitude, Código do país]
 * Não é exaustiva de propósito — cobre os principais hubs do mundo e
 * permite digitar qualquer código IATA de 3 letras manualmente.
 *
 * lat/lon são usados pelo motor para estimar distância (haversine),
 * gerar rotas de conexão plausíveis e precificar o modo demonstração.
 */
window.AIRPORTS = [
  // ---------- Brasil ----------
  ["GRU", "São Paulo (Guarulhos)", "Brasil", -23.4356, -46.4731, "BR"],
  ["CGH", "São Paulo (Congonhas)", "Brasil", -23.6266, -46.6556, "BR"],
  ["VCP", "Campinas (Viracopos)", "Brasil", -23.0074, -47.1345, "BR"],
  ["GIG", "Rio de Janeiro (Galeão)", "Brasil", -22.8099, -43.2506, "BR"],
  ["SDU", "Rio de Janeiro (Santos Dumont)", "Brasil", -22.9105, -43.1631, "BR"],
  ["BSB", "Brasília", "Brasil", -15.8697, -47.9208, "BR"],
  ["CNF", "Belo Horizonte (Confins)", "Brasil", -19.6244, -43.9719, "BR"],
  ["POA", "Porto Alegre", "Brasil", -29.9944, -51.1714, "BR"],
  ["CWB", "Curitiba", "Brasil", -25.5285, -49.1758, "BR"],
  ["REC", "Recife", "Brasil", -8.1264, -34.9236, "BR"],
  ["SSA", "Salvador", "Brasil", -12.9086, -38.3225, "BR"],
  ["FOR", "Fortaleza", "Brasil", -3.7763, -38.5326, "BR"],
  ["MAO", "Manaus", "Brasil", -3.0386, -60.0497, "BR"],
  ["BEL", "Belém", "Brasil", -1.3792, -48.4763, "BR"],
  ["FLN", "Florianópolis", "Brasil", -27.6705, -48.5525, "BR"],
  ["NAT", "Natal", "Brasil", -5.7681, -35.3762, "BR"],
  ["MCZ", "Maceió", "Brasil", -9.5108, -35.7917, "BR"],
  ["VIX", "Vitória", "Brasil", -20.2581, -40.2864, "BR"],
  ["GYN", "Goiânia", "Brasil", -16.6320, -49.2207, "BR"],
  ["CGB", "Cuiabá", "Brasil", -15.6529, -56.1167, "BR"],
  ["IGU", "Foz do Iguaçu", "Brasil", -25.6003, -54.4850, "BR"],
  ["JPA", "João Pessoa", "Brasil", -7.1484, -34.9506, "BR"],
  ["AJU", "Aracaju", "Brasil", -10.9840, -37.0703, "BR"],
  ["SLZ", "São Luís", "Brasil", -2.5853, -44.2341, "BR"],
  ["THE", "Teresina", "Brasil", -5.0599, -42.8235, "BR"],
  ["PMW", "Palmas", "Brasil", -10.2915, -48.3570, "BR"],
  ["CGR", "Campo Grande", "Brasil", -20.4689, -54.6725, "BR"],

  // ---------- América do Sul (resto) ----------
  ["EZE", "Buenos Aires (Ezeiza)", "Argentina", -34.8222, -58.5358, "AR"],
  ["AEP", "Buenos Aires (Aeroparque)", "Argentina", -34.5592, -58.4156, "AR"],
  ["SCL", "Santiago", "Chile", -33.3930, -70.7858, "CL"],
  ["LIM", "Lima", "Peru", -12.0219, -77.1143, "PE"],
  ["BOG", "Bogotá", "Colômbia", 4.7016, -74.1469, "CO"],
  ["MDE", "Medellín", "Colômbia", 6.1645, -75.4231, "CO"],
  ["UIO", "Quito", "Equador", -0.1292, -78.3575, "EC"],
  ["GYE", "Guayaquil", "Equador", -2.1574, -79.8836, "EC"],
  ["MVD", "Montevidéu", "Uruguai", -34.8384, -56.0308, "UY"],
  ["ASU", "Assunção", "Paraguai", -25.2399, -57.5199, "PY"],
  ["VVI", "Santa Cruz de la Sierra", "Bolívia", -17.6448, -63.1354, "BO"],
  ["CCS", "Caracas", "Venezuela", 10.6013, -66.9910, "VE"],

  // ---------- América do Norte / Central / Caribe ----------
  ["JFK", "Nova York (JFK)", "EUA", 40.6413, -73.7781, "US"],
  ["EWR", "Nova York (Newark)", "EUA", 40.6895, -74.1745, "US"],
  ["LGA", "Nova York (LaGuardia)", "EUA", 40.7769, -73.8740, "US"],
  ["LAX", "Los Angeles", "EUA", 33.9416, -118.4085, "US"],
  ["SFO", "São Francisco", "EUA", 37.6213, -122.3790, "US"],
  ["MIA", "Miami", "EUA", 25.7959, -80.2870, "US"],
  ["FLL", "Fort Lauderdale", "EUA", 26.0742, -80.1506, "US"],
  ["MCO", "Orlando", "EUA", 28.4312, -81.3081, "US"],
  ["ORD", "Chicago (O'Hare)", "EUA", 41.9742, -87.9073, "US"],
  ["ATL", "Atlanta", "EUA", 33.6407, -84.4277, "US"],
  ["DFW", "Dallas/Fort Worth", "EUA", 32.8998, -97.0403, "US"],
  ["IAH", "Houston", "EUA", 29.9902, -95.3368, "US"],
  ["BOS", "Boston", "EUA", 42.3656, -71.0096, "US"],
  ["SEA", "Seattle", "EUA", 47.4502, -122.3088, "US"],
  ["DEN", "Denver", "EUA", 39.8561, -104.6737, "US"],
  ["LAS", "Las Vegas", "EUA", 36.0840, -115.1537, "US"],
  ["IAD", "Washington (Dulles)", "EUA", 38.9531, -77.4565, "US"],
  ["PHL", "Filadélfia", "EUA", 39.8744, -75.2424, "US"],
  ["YYZ", "Toronto", "Canadá", 43.6777, -79.6248, "CA"],
  ["YUL", "Montreal", "Canadá", 45.4706, -73.7408, "CA"],
  ["YVR", "Vancouver", "Canadá", 49.1967, -123.1815, "CA"],
  ["MEX", "Cidade do México", "México", 19.4363, -99.0721, "MX"],
  ["CUN", "Cancún", "México", 21.0365, -86.8771, "MX"],
  ["GDL", "Guadalajara", "México", 20.5218, -103.3111, "MX"],
  ["PTY", "Cidade do Panamá", "Panamá", 9.0714, -79.3835, "PA"],
  ["SJO", "San José", "Costa Rica", 9.9939, -84.2088, "CR"],
  ["HAV", "Havana", "Cuba", 22.9892, -82.4091, "CU"],
  ["PUJ", "Punta Cana", "Rep. Dominicana", 18.5674, -68.3634, "DO"],
  ["SDQ", "Santo Domingo", "Rep. Dominicana", 18.4297, -69.6689, "DO"],

  // ---------- Europa ----------
  ["LHR", "Londres (Heathrow)", "Reino Unido", 51.4700, -0.4543, "GB"],
  ["LGW", "Londres (Gatwick)", "Reino Unido", 51.1537, -0.1821, "GB"],
  ["STN", "Londres (Stansted)", "Reino Unido", 51.8860, 0.2389, "GB"],
  ["LTN", "Londres (Luton)", "Reino Unido", 51.8747, -0.3683, "GB"],
  ["MAN", "Manchester", "Reino Unido", 53.3650, -2.2728, "GB"],
  ["DUB", "Dublin", "Irlanda", 53.4213, -6.2701, "IE"],
  ["CDG", "Paris (Charles de Gaulle)", "França", 49.0097, 2.5479, "FR"],
  ["ORY", "Paris (Orly)", "França", 48.7262, 2.3652, "FR"],
  ["NCE", "Nice", "França", 43.6584, 7.2159, "FR"],
  ["LYS", "Lyon", "França", 45.7256, 5.0811, "FR"],
  ["MAD", "Madri", "Espanha", 40.4983, -3.5676, "ES"],
  ["BCN", "Barcelona", "Espanha", 41.2974, 2.0833, "ES"],
  ["AGP", "Málaga", "Espanha", 36.6749, -4.4991, "ES"],
  ["PMI", "Palma de Maiorca", "Espanha", 39.5517, 2.7388, "ES"],
  ["LIS", "Lisboa", "Portugal", 38.7742, -9.1342, "PT"],
  ["OPO", "Porto", "Portugal", 41.2481, -8.6814, "PT"],
  ["FCO", "Roma (Fiumicino)", "Itália", 41.8003, 12.2389, "IT"],
  ["MXP", "Milão (Malpensa)", "Itália", 45.6306, 8.7281, "IT"],
  ["VCE", "Veneza", "Itália", 45.5053, 12.3519, "IT"],
  ["NAP", "Nápoles", "Itália", 40.8860, 14.2908, "IT"],
  ["FRA", "Frankfurt", "Alemanha", 50.0379, 8.5622, "DE"],
  ["MUC", "Munique", "Alemanha", 48.3538, 11.7861, "DE"],
  ["BER", "Berlim", "Alemanha", 52.3667, 13.5033, "DE"],
  ["DUS", "Düsseldorf", "Alemanha", 51.2895, 6.7668, "DE"],
  ["HAM", "Hamburgo", "Alemanha", 53.6304, 9.9882, "DE"],
  ["AMS", "Amsterdã", "Holanda", 52.3105, 4.7683, "NL"],
  ["BRU", "Bruxelas", "Bélgica", 50.9014, 4.4844, "BE"],
  ["ZRH", "Zurique", "Suíça", 47.4647, 8.5492, "CH"],
  ["GVA", "Genebra", "Suíça", 46.2381, 6.1090, "CH"],
  ["VIE", "Viena", "Áustria", 48.1103, 16.5697, "AT"],
  ["CPH", "Copenhague", "Dinamarca", 55.6180, 12.6508, "DK"],
  ["ARN", "Estocolmo", "Suécia", 59.6519, 17.9186, "SE"],
  ["OSL", "Oslo", "Noruega", 60.1976, 11.1004, "NO"],
  ["HEL", "Helsinque", "Finlândia", 60.3172, 24.9633, "FI"],
  ["WAW", "Varsóvia", "Polônia", 52.1657, 20.9671, "PL"],
  ["PRG", "Praga", "Rep. Tcheca", 50.1008, 14.2600, "CZ"],
  ["BUD", "Budapeste", "Hungria", 47.4298, 19.2611, "HU"],
  ["ATH", "Atenas", "Grécia", 37.9364, 23.9445, "GR"],
  ["IST", "Istambul", "Turquia", 41.2753, 28.7519, "TR"],
  ["SAW", "Istambul (Sabiha)", "Turquia", 40.8986, 29.3092, "TR"],
  ["SVO", "Moscou (Sheremetyevo)", "Rússia", 55.9726, 37.4146, "RU"],
  ["KEF", "Reykjavík", "Islândia", 63.9850, -22.6056, "IS"],

  // ---------- Oriente Médio / África ----------
  ["DXB", "Dubai", "Emirados Árabes", 25.2532, 55.3657, "AE"],
  ["AUH", "Abu Dhabi", "Emirados Árabes", 24.4330, 54.6511, "AE"],
  ["DOH", "Doha", "Catar", 25.2731, 51.6081, "QA"],
  ["RUH", "Riade", "Arábia Saudita", 24.9576, 46.6988, "SA"],
  ["JED", "Jidá", "Arábia Saudita", 21.6796, 39.1565, "SA"],
  ["TLV", "Tel Aviv", "Israel", 32.0114, 34.8867, "IL"],
  ["CAI", "Cairo", "Egito", 30.1219, 31.4056, "EG"],
  ["JNB", "Joanesburgo", "África do Sul", -26.1392, 28.2460, "ZA"],
  ["CPT", "Cidade do Cabo", "África do Sul", -33.9690, 18.6021, "ZA"],
  ["NBO", "Nairóbi", "Quênia", -1.3192, 36.9278, "KE"],
  ["ADD", "Adis Abeba", "Etiópia", 8.9779, 38.7993, "ET"],
  ["LOS", "Lagos", "Nigéria", 6.5774, 3.3212, "NG"],
  ["CMN", "Casablanca", "Marrocos", 33.3675, -7.5900, "MA"],
  ["DKR", "Dakar", "Senegal", 14.6710, -17.0733, "SN"],

  // ---------- Ásia ----------
  ["HKG", "Hong Kong", "Hong Kong", 22.3080, 113.9185, "HK"],
  ["SIN", "Singapura", "Singapura", 1.3644, 103.9915, "SG"],
  ["BKK", "Bangcoc (Suvarnabhumi)", "Tailândia", 13.6900, 100.7501, "TH"],
  ["DMK", "Bangcoc (Don Mueang)", "Tailândia", 13.9126, 100.6068, "TH"],
  ["KUL", "Kuala Lumpur", "Malásia", 2.7456, 101.7099, "MY"],
  ["CGK", "Jacarta", "Indonésia", -6.1256, 106.6558, "ID"],
  ["DPS", "Bali (Denpasar)", "Indonésia", -8.7482, 115.1672, "ID"],
  ["MNL", "Manila", "Filipinas", 14.5086, 121.0198, "PH"],
  ["NRT", "Tóquio (Narita)", "Japão", 35.7720, 140.3929, "JP"],
  ["HND", "Tóquio (Haneda)", "Japão", 35.5494, 139.7798, "JP"],
  ["KIX", "Osaka (Kansai)", "Japão", 34.4273, 135.2440, "JP"],
  ["ICN", "Seul (Incheon)", "Coreia do Sul", 37.4602, 126.4407, "KR"],
  ["PEK", "Pequim (Capital)", "China", 40.0799, 116.6031, "CN"],
  ["PKX", "Pequim (Daxing)", "China", 39.5098, 116.4109, "CN"],
  ["PVG", "Xangai (Pudong)", "China", 31.1443, 121.8083, "CN"],
  ["CAN", "Cantão (Guangzhou)", "China", 23.3924, 113.2988, "CN"],
  ["SZX", "Shenzhen", "China", 22.6393, 113.8107, "CN"],
  ["TPE", "Taipé", "Taiwan", 25.0777, 121.2328, "TW"],
  ["DEL", "Nova Délhi", "Índia", 28.5562, 77.1000, "IN"],
  ["BOM", "Mumbai", "Índia", 19.0896, 72.8656, "IN"],
  ["BLR", "Bangalore", "Índia", 13.1986, 77.7066, "IN"],
  ["MAA", "Chennai", "Índia", 12.9941, 80.1709, "IN"],
  ["CMB", "Colombo", "Sri Lanka", 7.1808, 79.8841, "LK"],
  ["KTM", "Katmandu", "Nepal", 27.6966, 85.3591, "NP"],
  ["MLE", "Malé (Maldivas)", "Maldivas", 4.1918, 73.5291, "MV"],

  // ---------- Oceania ----------
  ["SYD", "Sydney", "Austrália", -33.9399, 151.1753, "AU"],
  ["MEL", "Melbourne", "Austrália", -37.6690, 144.8410, "AU"],
  ["BNE", "Brisbane", "Austrália", -27.3842, 153.1175, "AU"],
  ["PER", "Perth", "Austrália", -31.9385, 115.9672, "AU"],
  ["AKL", "Auckland", "Nova Zelândia", -37.0082, 174.7850, "NZ"],
  ["NAN", "Nadi (Fiji)", "Fiji", -17.7554, 177.4434, "FJ"]
];

window.AIRPORT_INDEX = (function () {
  var idx = {};
  window.AIRPORTS.forEach(function (a) { idx[a[0]] = a; });
  return idx;
})();

/*
 * Grupos de cidade ("todos os aeroportos") — códigos de área metropolitana.
 * Formato: [código, Cidade, País, [aeroportos membros]]
 * Ao buscar por um desses códigos, o motor varre TODOS os aeroportos da lista.
 * Só incluímos grupos cujo código não colide com um aeroporto da base.
 */
window.CITY_GROUPS = [
  ["SAO", "São Paulo — todos os aeroportos", "Brasil", ["GRU", "CGH", "VCP"]],
  ["RIO", "Rio de Janeiro — todos os aeroportos", "Brasil", ["GIG", "SDU"]],
  ["NYC", "Nova York — todos os aeroportos", "EUA", ["JFK", "EWR", "LGA"]],
  ["LON", "Londres — todos os aeroportos", "Reino Unido", ["LHR", "LGW", "STN", "LTN"]],
  ["PAR", "Paris — todos os aeroportos", "França", ["CDG", "ORY"]],
  ["BUE", "Buenos Aires — todos os aeroportos", "Argentina", ["EZE", "AEP"]],
  ["TYO", "Tóquio — todos os aeroportos", "Japão", ["NRT", "HND"]],
  ["BJS", "Pequim — todos os aeroportos", "China", ["PEK", "PKX"]]
];

window.CITY_GROUP_INDEX = (function () {
  var idx = {};
  window.CITY_GROUPS.forEach(function (g) { idx[g[0]] = g; });
  return idx;
})();
