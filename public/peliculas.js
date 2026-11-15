// movieRetos · las películas del juego.
// [serie, nº de carta, título, año, dirección, Óscar ganados (competitivos), temáticas]
// Series: az = Azul, am = Amarilla, ve = Verde, ro = Rosa, in = Infantil, nu = Estrenos 2020–2026, gr = Grandes que faltan, es = Cine español, im = Descubrimientos (az, am, ve y ro son las de la baraja original)
// Temáticas: fam = para toda la familia, ani = animación, com = comedia, acc = acción y aventura,
// mie = miedo y suspense, rom = romance, cf = ciencia ficción y fantasía, dra = drama,
// his = historia y guerra, cri = crimen y mafia, mus = música y baile
const PELICULAS = [
["az",1,"Moulin Rouge",2001,"Baz Luhrmann",2,"mus+rom+dra"],
["az",2,"Jumanji",1995,"Joe Johnston",0,"fam+acc+cf"],
["az",3,"Harry Potter y la piedra filosofal",2001,"Chris Columbus",0,"fam+cf+acc"],
["az",4,"Terminator 2: El juicio final",1991,"James Cameron",4,"acc+cf"],
["az",5,"La historia interminable",1984,"Wolfgang Petersen",0,"fam+cf+acc"],
["az",6,"Tiburón",1975,"Steven Spielberg",3,"mie+acc"],
["az",7,"Indiana Jones: En busca del arca perdida",1981,"Steven Spielberg",4,"acc"],
["az",8,"Soy leyenda",2007,"Francis Lawrence",0,"cf+mie+acc"],
["az",9,"El rey león",1994,"Roger Allers, Rob Minkoff",2,"fam+ani+mus"],
["az",10,"El señor de los anillos: El retorno del rey",2003,"Peter Jackson",11,"cf+acc"],
["az",11,"Cazafantasmas",1984,"Ivan Reitman",0,"fam+com+cf"],
["az",12,"Armageddon",1998,"Michael Bay",0,"acc+cf"],
["az",13,"Ice Age: La edad de hielo",2002,"Chris Wedge, Carlos Saldanha",0,"fam+ani+com"],
["az",14,"Grease",1978,"Randal Kleiser",0,"mus+rom+com"],
["az",15,"Piratas del Caribe: La maldición de la Perla Negra",2003,"Gore Verbinski",0,"acc+cf+com"],
["az",16,"Jurassic Park",1993,"Steven Spielberg",3,"acc+cf"],
["az",17,"Jurassic World",2015,"Colin Trevorrow",0,"acc+cf"],
["az",18,"Leyendas de pasión",1994,"Edward Zwick",1,"dra+rom"],
["az",19,"Braveheart",1995,"Mel Gibson",5,"his+acc+dra"],
["az",20,"Crepúsculo",2008,"Catherine Hardwicke",0,"rom+cf"],
["az",21,"Men in Black",1997,"Barry Sonnenfeld",1,"cf+com+acc"],
["az",22,"Buscando a Nemo",2003,"Andrew Stanton, Lee Unkrich",1,"fam+ani+com"],
["az",23,"Batman: El caballero oscuro",2008,"Christopher Nolan",2,"acc+cri"],
["az",24,"Viaje al centro de la Tierra",2008,"Eric Brevig",0,"fam+acc+cf"],
["az",25,"Casper",1995,"Brad Silberling",0,"fam+com+cf"],
["az",26,"Pretty Woman",1990,"Garry Marshall",0,"rom+com"],
["az",27,"Pearl Harbor",2001,"Michael Bay",1,"his+acc+rom"],
["az",28,"King Kong",2005,"Peter Jackson",3,"acc+cf"],
["az",29,"Superman Returns",2006,"Bryan Singer",0,"acc+cf"],
["az",30,"Titanic",1997,"James Cameron",11,"rom+dra+his"],
["az",31,"E.T. el extraterrestre",1982,"Steven Spielberg",4,"fam+cf"],
["az",32,"El renacido",2015,"Alejandro González Iñárritu",3,"dra+acc+his"],
["az",33,"Forrest Gump",1994,"Robert Zemeckis",6,"dra+com"],
["az",34,"Rocky",1976,"John G. Avildsen",3,"dra"],
["az",35,"Star Wars IV: Una nueva esperanza",1977,"George Lucas",6,"fam+cf+acc"],
["az",36,"Gladiator",2000,"Ridley Scott",5,"acc+his+dra"],
["az",37,"American History X",1998,"Tony Kaye",0,"dra+cri"],
["az",38,"Pulp Fiction",1994,"Quentin Tarantino",1,"cri+com"],
["az",39,"El padrino",1972,"Francis Ford Coppola",3,"cri+dra"],
["az",40,"La bella y la bestia",1991,"Gary Trousdale, Kirk Wise",2,"fam+ani+mus"],
["az",41,"La naranja mecánica",1971,"Stanley Kubrick",0,"dra+cri+cf"],
["az",42,"La lista de Schindler",1993,"Steven Spielberg",7,"his+dra"],
["az",43,"El club de la lucha",1999,"David Fincher",0,"dra+mie"],
["az",44,"El silencio de los corderos",1991,"Jonathan Demme",5,"mie+cri"],
["az",45,"Matrix",1999,"Lana y Lilly Wachowski",4,"cf+acc"],
["az",46,"V de Vendetta",2005,"James McTeigue",0,"cf+acc+dra"],
["az",47,"La vida de Brian",1979,"Terry Jones",0,"com"],
["az",48,"Salvar al soldado Ryan",1998,"Steven Spielberg",5,"his+acc+dra"],
["az",49,"El sexto sentido",1999,"M. Night Shyamalan",0,"mie+dra"],
["az",50,"300",2006,"Zack Snyder",0,"acc+his"],
["az",51,"Kill Bill: Volumen 1",2003,"Quentin Tarantino",0,"acc+cri"],
["az",52,"Million Dollar Baby",2004,"Clint Eastwood",4,"dra"],
["az",53,"Ocean's Eleven",2001,"Steven Soderbergh",0,"cri+com"],
["az",54,"Mary Poppins",1964,"Robert Stevenson",5,"fam+mus+com"],
["az",55,"Infiltrados",2006,"Martin Scorsese",4,"cri+dra"],
["az",56,"La jungla de cristal",1988,"John McTiernan",0,"acc"],
["az",57,"Vacaciones",2015,"John Francis Daley, Jonathan Goldstein",0,"com"],
["az",58,"Casino Royale",2006,"Martin Campbell",0,"acc"],
["az",59,"Seven",1995,"David Fincher",0,"mie+cri"],
["az",60,"American Beauty",1999,"Sam Mendes",5,"dra+com"],
["az",61,"Eduardo Manostijeras",1990,"Tim Burton",0,"cf+rom+dra"],
["az",62,"Rambo: Acorralado",1982,"Ted Kotcheff",0,"acc"],
["az",63,"El show de Truman",1998,"Peter Weir",0,"dra+com+cf"],
["az",64,"La milla verde",1999,"Frank Darabont",0,"dra+cf"],
["az",65,"Los puentes de Madison",1995,"Clint Eastwood",0,"rom+dra"],
["az",66,"El indomable Will Hunting",1997,"Gus Van Sant",2,"dra"],
["az",67,"El club de los poetas muertos",1989,"Peter Weir",1,"dra"],
["az",68,"Abierto hasta el amanecer",1996,"Robert Rodriguez",0,"mie+acc+cri"],
["az",69,"El curioso caso de Benjamin Button",2008,"David Fincher",3,"dra+rom+cf"],
["az",70,"Ghost: Más allá del amor",1990,"Jerry Zucker",2,"rom+cf+dra"],
["az",71,"Dirty Dancing",1987,"Emile Ardolino",1,"mus+rom"],
["az",72,"Solo en casa",1990,"Chris Columbus",0,"fam+com"],
["az",73,"Ace Ventura, un detective diferente",1994,"Tom Shadyac",0,"com"],
["az",74,"La roca",1996,"Michael Bay",0,"acc"],
["az",75,"Una mente maravillosa",2001,"Ron Howard",4,"dra"],
["az",76,"Un ciudadano ejemplar",2009,"F. Gary Gray",0,"cri+mie+acc"],
["az",77,"Los Goonies",1985,"Richard Donner",0,"fam+acc+com"],
["az",78,"Toy Story",1995,"John Lasseter",0,"fam+ani+com"],
["az",79,"Aladdin",1992,"John Musker, Ron Clements",2,"fam+ani+mus"],
["az",80,"La sirenita",1989,"John Musker, Ron Clements",2,"fam+ani+mus"],
["az",81,"Náufrago",2000,"Robert Zemeckis",0,"dra"],
["az",82,"Resacón en Las Vegas",2009,"Todd Phillips",0,"com"],
["az",83,"Atrapado en el tiempo",1993,"Harold Ramis",0,"com+rom+cf"],
["az",84,"Hombres de honor",2000,"George Tillman Jr.",0,"dra"],
["az",85,"Yo, el halcón",1987,"Menahem Golan",0,"dra+acc"],
["az",86,"El diario de Noa",2004,"Nick Cassavetes",0,"rom+dra"],
["az",87,"Un domingo cualquiera",1999,"Oliver Stone",0,"dra"],
["az",88,"Jerry Maguire",1996,"Cameron Crowe",1,"dra+rom+com"],
["az",89,"Dos tontos muy tontos",1994,"Peter y Bobby Farrelly",0,"com"],
["az",90,"Apolo 13",1995,"Ron Howard",2,"his+dra"],
["az",91,"Los padres de ella",2000,"Jay Roach",0,"com"],
["az",92,"X-Men",2000,"Bryan Singer",0,"acc+cf"],
["az",93,"Superdetective en Hollywood",1984,"Martin Brest",0,"acc+com+cri"],
["az",94,"Big",1988,"Penny Marshall",0,"com+cf"],
["az",95,"Socios y sabuesos",1989,"Roger Spottiswoode",0,"com+cri"],
["az",96,"El chico de oro",1986,"Michael Ritchie",0,"com+acc+cf"],
["az",97,"El príncipe de Zamunda",1988,"John Landis",0,"com+rom"],
["az",98,"En busca de la felicidad",2006,"Gabriele Muccino",0,"dra"],
["az",99,"Lo que la verdad esconde",2000,"Robert Zemeckis",0,"mie+cf"],
["az",100,"Origen",2010,"Christopher Nolan",4,"cf+acc+mie"],
["az",101,"Y entonces llegó ella",2004,"John Hamburg",0,"com+rom"],
["az",102,"Shutter Island",2010,"Martin Scorsese",0,"mie"],
["az",103,"El lobo de Wall Street",2013,"Martin Scorsese",0,"dra+com+cri"],
["az",104,"Notting Hill",1999,"Roger Michell",0,"rom+com"],
["az",105,"Love Actually",2003,"Richard Curtis",0,"rom+com"],
["az",106,"Un padre en apuros",1996,"Brian Levant",0,"fam+com"],
["az",107,"La tormenta perfecta",2000,"Wolfgang Petersen",0,"dra+acc"],
["az",108,"Siete almas",2008,"Gabriele Muccino",0,"dra"],
["az",109,"Algo pasa con Mary",1998,"Peter y Bobby Farrelly",0,"com+rom"],
["az",110,"Deep Impact",1998,"Mimi Leder",0,"cf+dra"],
["az",111,"Avatar",2009,"James Cameron",3,"cf+acc"],
["az",112,"The Ring",2002,"Gore Verbinski",0,"mie"],
["az",113,"La vida es bella",1997,"Roberto Benigni",3,"dra+com+his"],
["az",114,"Cadena perpetua",1994,"Frank Darabont",0,"dra"],
["az",115,"Gremlins",1984,"Joe Dante",0,"com+mie+cf"],
["az",116,"Karate Kid",1984,"John G. Avildsen",0,"fam+dra+acc"],
["az",117,"Regreso al futuro",1985,"Robert Zemeckis",1,"fam+cf+com"],
["az",118,"Guardianes de la galaxia",2014,"James Gunn",0,"cf+acc+com"],
["az",119,"El planeta de los simios",2001,"Tim Burton",0,"cf+acc"],
["az",120,"El resplandor",1980,"Stanley Kubrick",0,"mie"],
["az",121,"2012",2009,"Roland Emmerich",0,"acc+cf"],
["az",122,"Loca academia de policía",1984,"Hugh Wilson",0,"com"],
["az",123,"Lo imposible",2012,"J. A. Bayona",0,"dra+his"],
["az",124,"Tarzán",1999,"Kevin Lima, Chris Buck",1,"fam+ani+acc"],
["az",125,"El pianista",2002,"Roman Polanski",3,"his+dra"],
["az",126,"Ben-Hur",1959,"William Wyler",11,"his+dra+acc"],
["az",127,"La chaqueta metálica",1987,"Stanley Kubrick",0,"his+dra"],
["az",128,"Space Jam",1996,"Joe Pytka",0,"fam+ani+com"],
["am",1,"Ha nacido una estrella",2018,"Bradley Cooper",1,"mus+rom+dra"],
["am",2,"Sin límites",2011,"Neil Burger",0,"cf+mie"],
["am",3,"It",2017,"Andy Muschietti",0,"mie"],
["am",4,"Enredados",2010,"Nathan Greno, Byron Howard",0,"fam+ani+mus"],
["am",5,"WALL·E",2008,"Andrew Stanton",1,"fam+ani+cf"],
["am",6,"Apocalypse Now",1979,"Francis Ford Coppola",2,"his+dra"],
["am",7,"Vengadores: Endgame",2019,"Anthony y Joe Russo",0,"acc+cf"],
["am",8,"Big Fish",2003,"Tim Burton",0,"dra+cf"],
["am",9,"Pinocho",2019,"Matteo Garrone",0,"cf+dra"],
["am",10,"Reservoir Dogs",1992,"Quentin Tarantino",0,"cri"],
["am",11,"El gran Lebowski",1998,"Joel Coen",0,"com+cri"],
["am",12,"Solo los tontos se enamoran",1997,"Andy Tennant",0,"rom+com"],
["am",13,"¿En qué piensan las mujeres?",2000,"Nancy Meyers",0,"com+rom"],
["am",14,"8 millas",2002,"Curtis Hanson",1,"mus+dra"],
["am",15,"Joker",2019,"Todd Phillips",2,"dra+cri"],
["am",16,"Logan",2017,"James Mangold",0,"acc+cf+dra"],
["am",17,"Bohemian Rhapsody",2018,"Bryan Singer",4,"mus+dra"],
["am",18,"Psicosis",1960,"Alfred Hitchcock",0,"mie"],
["am",19,"La ciudad de las estrellas (La La Land)",2016,"Damien Chazelle",6,"mus+rom+dra"],
["am",20,"Tres anuncios en las afueras",2017,"Martin McDonagh",2,"dra+cri"],
["am",21,"Creed: La leyenda de Rocky",2015,"Ryan Coogler",0,"dra"],
["am",22,"Focus",2015,"Glenn Ficarra, John Requa",0,"cri+rom+com"],
["am",23,"Campeones",2018,"Javier Fesser",0,"com+dra"],
["am",24,"El puente de los espías",2015,"Steven Spielberg",1,"his+dra"],
["am",25,"El bueno, el feo y el malo",1966,"Sergio Leone",0,"acc"],
["am",26,"Cenicienta",2015,"Kenneth Branagh",0,"fam+rom+cf"],
["am",27,"La red social",2010,"David Fincher",3,"dra"],
["am",28,"Cisne negro",2010,"Darren Aronofsky",1,"mie+dra+mus"],
["am",29,"Drive",2011,"Nicolas Winding Refn",0,"cri+acc+dra"],
["am",30,"La llegada",2016,"Denis Villeneuve",1,"cf+dra"],
["am",31,"El hilo invisible",2017,"Paul Thomas Anderson",1,"dra+rom"],
["am",32,"La verdad duele",2015,"Peter Landesman",0,"dra"],
["am",33,"Déjame salir",2017,"Jordan Peele",1,"mie"],
["am",34,"Parásitos",2019,"Bong Joon-ho",4,"dra+mie"],
["am",35,"Érase una vez en… Hollywood",2019,"Quentin Tarantino",2,"com+dra"],
["am",36,"El irlandés",2019,"Martin Scorsese",0,"cri+dra"],
["am",37,"Greenland",2020,"Ric Roman Waugh",0,"acc+cf"],
["am",38,"El juicio de los 7 de Chicago",2020,"Aaron Sorkin",0,"dra+his"],
["am",39,"Tenet",2020,"Christopher Nolan",1,"cf+acc"],
["am",40,"Aves de presa",2020,"Cathy Yan",0,"acc+com"],
["am",41,"Ready Player One",2018,"Steven Spielberg",0,"cf+acc"],
["am",42,"Instinto básico",1992,"Paul Verhoeven",0,"mie+cri"],
["am",43,"Infiltrados en clase",2012,"Phil Lord, Christopher Miller",0,"com+acc"],
["am",44,"Múltiple",2016,"M. Night Shyamalan",0,"mie"],
["am",45,"1917",2019,"Sam Mendes",3,"his+dra"],
["am",46,"The Gentlemen: Los señores de la mafia",2019,"Guy Ritchie",0,"cri+com"],
["am",47,"Ad Astra",2019,"James Gray",0,"cf+dra"],
["am",48,"Puñales por la espalda",2019,"Rian Johnson",0,"cri+com"],
["am",49,"Yesterday",2019,"Danny Boyle",0,"com+mus+rom"],
["am",50,"Jumanji: Bienvenidos a la jungla",2017,"Jake Kasdan",0,"acc+com+cf"],
["am",51,"Whiplash",2014,"Damien Chazelle",3,"mus+dra"],
["am",52,"The Game",1997,"David Fincher",0,"mie"],
["am",53,"The Imitation Game",2014,"Morten Tyldum",1,"his+dra"],
["am",54,"Alguien voló sobre el nido del cuco",1975,"Miloš Forman",5,"dra"],
["am",55,"Spotlight",2015,"Tom McCarthy",2,"dra"],
["am",56,"El aviador",2004,"Martin Scorsese",5,"dra"],
["am",57,"Drácula de Bram Stoker",1992,"Francis Ford Coppola",3,"mie+rom"],
["am",58,"Moonlight",2016,"Barry Jenkins",3,"dra"],
["am",59,"Mejor imposible",1997,"James L. Brooks",2,"com+rom+dra"],
["am",60,"Cara a cara",1997,"John Woo",0,"acc+cri"],
["am",61,"La forma del agua",2017,"Guillermo del Toro",4,"rom+cf+dra"],
["am",62,"Coco",2017,"Lee Unkrich, Adrián Molina",2,"fam+ani+mus"],
["am",63,"Slumdog Millionaire",2008,"Danny Boyle",8,"dra+rom"],
["am",64,"El vuelo del Fénix",2004,"John Moore",0,"acc+dra"],
["am",65,"Sospechosos habituales",1995,"Bryan Singer",2,"cri+mie"],
["am",66,"El paciente inglés",1996,"Anthony Minghella",9,"rom+dra+his"],
["am",67,"El color del dinero",1986,"Martin Scorsese",1,"dra"],
["am",68,"Camino a la perdición",2002,"Sam Mendes",1,"cri+dra"],
["am",69,"La joya del Nilo",1985,"Lewis Teague",0,"acc+com+rom"],
["am",70,"Frequency",2000,"Gregory Hoblit",0,"cf+mie"],
["am",71,"El mago de Oz",1939,"Victor Fleming",2,"fam+mus+cf"],
["am",72,"El patriota",2000,"Roland Emmerich",0,"his+acc"],
["am",73,"Harry Potter y las reliquias de la muerte: Parte 2",2011,"David Yates",0,"cf+acc"],
["am",74,"American Pie",1999,"Paul y Chris Weitz",0,"com"],
["am",75,"Gangs of New York",2002,"Martin Scorsese",0,"his+cri+dra"],
["am",76,"El padrino: Parte II",1974,"Francis Ford Coppola",6,"cri+dra"],
["am",77,"2001: Una odisea del espacio",1968,"Stanley Kubrick",1,"cf"],
["am",78,"Indiana Jones y la última cruzada",1989,"Steven Spielberg",1,"acc"],
["am",79,"Papillon",1973,"Franklin J. Schaffner",0,"dra+acc"],
["am",80,"El señor de los anillos: Las dos torres",2002,"Peter Jackson",2,"cf+acc"],
["am",81,"Star Wars V: El imperio contraataca",1980,"Irvin Kershner",1,"fam+cf+acc"],
["am",82,"Fargo",1996,"Joel Coen",2,"cri+com"],
["am",83,"El discurso del rey",2010,"Tom Hooper",4,"his+dra"],
["am",84,"Cincuenta sombras de Grey",2015,"Sam Taylor-Johnson",0,"rom+dra"],
["am",85,"Depredador",1987,"John McTiernan",0,"acc+cf"],
["am",86,"Beethoven: Uno más de la familia",1992,"Brian Levant",0,"fam+com"],
["am",87,"The Town: Ciudad de ladrones",2010,"Ben Affleck",0,"cri+acc"],
["am",88,"Green Book",2018,"Peter Farrelly",3,"dra+com"],
["am",89,"Escuadrón suicida",2016,"David Ayer",1,"acc+cf"],
["am",90,"Dogma",1999,"Kevin Smith",0,"com+cf"],
["am",91,"Snatch: Cerdos y diamantes",2000,"Guy Ritchie",0,"cri+com"],
["am",92,"Four Rooms",1995,"Anders, Rockwell, Rodriguez, Tarantino",0,"com"],
["am",93,"El Grinch",2000,"Ron Howard",1,"fam+com"],
["am",94,"Call Me by Your Name",2017,"Luca Guadagnino",1,"rom+dra"],
["am",95,"West Side Story",2021,"Steven Spielberg",1,"mus+rom+dra"],
["am",96,"La guerra de los mundos",2005,"Steven Spielberg",0,"cf+acc"],
["am",97,"Amadeus",1984,"Miloš Forman",8,"mus+dra+his"],
["am",98,"Donnie Brasco",1997,"Mike Newell",0,"cri+dra"],
["am",99,"Chicago",2002,"Rob Marshall",6,"mus+cri"],
["am",100,"Siete años en el Tíbet",1997,"Jean-Jacques Annaud",0,"dra+his"],
["am",101,"Ases calientes",2006,"Joe Carnahan",0,"acc+cri"],
["am",102,"Tropic Thunder",2008,"Ben Stiller",0,"com+acc"],
["am",103,"RoboCop",1987,"Paul Verhoeven",0,"acc+cf"],
["am",104,"El viaje de Chihiro",2001,"Hayao Miyazaki",1,"fam+ani+cf"],
["am",105,"Mystic River",2003,"Clint Eastwood",2,"dra+cri"],
["am",106,"Noche de fin de año",2011,"Garry Marshall",0,"rom+com"],
["am",107,"Noche en el museo",2006,"Shawn Levy",0,"fam+com+cf"],
["am",108,"Sleepers",1996,"Barry Levinson",0,"dra+cri"],
["am",109,"Pesadilla antes de Navidad",1993,"Henry Selick",0,"fam+ani+mus"],
["am",110,"Alejandro Magno",2004,"Oliver Stone",0,"his+dra"],
["am",111,"El precio del poder (Scarface)",1983,"Brian De Palma",0,"cri+dra"],
["am",112,"El bar Coyote",2000,"David McNally",0,"mus+rom+dra"],
["am",113,"Uno de los nuestros",1990,"Martin Scorsese",1,"cri+dra"],
["am",114,"In Time",2011,"Andrew Niccol",0,"cf+acc"],
["am",115,"La leyenda de Bagger Vance",2000,"Robert Redford",0,"dra"],
["am",116,"La playa",2000,"Danny Boyle",0,"dra+mie"],
["am",117,"Rain Man",1988,"Barry Levinson",4,"dra+com"],
["am",118,"Bienvenidos a Zombieland",2009,"Ruben Fleischer",0,"com+mie+acc"],
["am",119,"Encuentros en la tercera fase",1977,"Steven Spielberg",1,"cf+dra"],
["am",120,"The Equalizer",2014,"Antoine Fuqua",0,"acc+cri"],
["am",121,"Eternamente joven",1992,"Steve Miner",0,"rom+dra+cf"],
["am",122,"La terminal",2004,"Steven Spielberg",0,"com+dra+rom"],
["am",123,"Ali",2001,"Michael Mann",0,"dra"],
["am",124,"Blade Runner 2049",2017,"Denis Villeneuve",2,"cf"],
["am",125,"La delgada línea roja",1998,"Terrence Malick",0,"his+dra"],
["am",126,"No es país para viejos",2007,"Joel y Ethan Coen",4,"cri+mie"],
["am",127,"Mamma Mia!",2008,"Phyllida Lloyd",0,"mus+com+rom"],
["am",128,"Torrente, el brazo tonto de la ley",1998,"Santiago Segura",0,"com+cri"],
["ve",1,"Independence Day",1996,"Roland Emmerich",1,"cf+acc"],
["ve",2,"Munich",2005,"Steven Spielberg",0,"his+dra"],
["ve",3,"La habitación",2015,"Lenny Abrahamson",1,"dra"],
["ve",4,"First Man",2018,"Damien Chazelle",1,"his+dra"],
["ve",5,"Cuando éramos soldados",2002,"Randall Wallace",0,"his+acc"],
["ve",6,"Vengadores: Infinity War",2018,"Anthony y Joe Russo",0,"acc+cf"],
["ve",7,"Collateral",2004,"Michael Mann",0,"cri+acc+mie"],
["ve",8,"Perdita Durango",1997,"Álex de la Iglesia",0,"cri+acc"],
["ve",9,"Infiltrado en el KKKlan",2018,"Spike Lee",1,"dra+cri+com"],
["ve",10,"La novia cadáver",2005,"Tim Burton, Mike Johnson",0,"fam+ani+rom"],
["ve",11,"Asesinos natos",1994,"Oliver Stone",0,"cri+acc"],
["ve",12,"La princesa prometida",1987,"Rob Reiner",0,"fam+acc+rom"],
["ve",13,"Judy",2019,"Rupert Goold",1,"mus+dra"],
["ve",14,"Poltergeist",1982,"Tobe Hooper",0,"mie"],
["ve",15,"Esta casa es una ruina",1986,"Richard Benjamin",0,"com"],
["ve",16,"La carretera",2009,"John Hillcoat",0,"dra+cf"],
["ve",17,"Gandhi",1982,"Richard Attenborough",8,"his+dra"],
["ve",18,"La suerte de los Logan",2017,"Steven Soderbergh",0,"cri+com"],
["ve",19,"Roma",2018,"Alfonso Cuarón",3,"dra"],
["ve",20,"Cuando Harry encontró a Sally",1989,"Rob Reiner",0,"rom+com"],
["ve",21,"Master and Commander",2003,"Peter Weir",2,"his+acc"],
["ve",22,"Nosotros",2019,"Jordan Peele",0,"mie"],
["ve",23,"Toro salvaje",1980,"Martin Scorsese",2,"dra"],
["ve",24,"Desperado",1995,"Robert Rodriguez",0,"acc+cri"],
["ve",25,"Dos hombres y un destino",1969,"George Roy Hill",4,"acc+cri"],
["ve",26,"El último emperador",1987,"Bernardo Bertolucci",9,"his+dra"],
["ve",27,"My Girl",1991,"Howard Zieff",0,"dra+com"],
["ve",28,"Her",2013,"Spike Jonze",1,"rom+cf+dra"],
["ve",29,"Instinto",1999,"Jon Turteltaub",0,"dra+mie"],
["ve",30,"Amor y otras drogas",2010,"Edward Zwick",0,"rom+com+dra"],
["ve",31,"Érase una vez en América",1984,"Sergio Leone",0,"cri+dra"],
["ve",32,"Los Picapiedra",1994,"Brian Levant",0,"fam+com"],
["ve",33,"Alicia en el país de las maravillas",2010,"Tim Burton",2,"fam+cf+acc"],
["ve",34,"El efecto mariposa",2004,"Eric Bress, J. Mackye Gruber",0,"cf+mie+dra"],
["ve",35,"Los ángeles de Charlie",2000,"McG",0,"acc+com"],
["ve",36,"Mad Max: Furia en la carretera",2015,"George Miller",6,"acc+cf"],
["ve",37,"Casino",1995,"Martin Scorsese",0,"cri+dra"],
["ve",38,"Los juegos del hambre: Sinsajo. Parte 2",2015,"Francis Lawrence",0,"cf+acc"],
["ve",39,"Pitch Black",2000,"David Twohy",0,"cf+mie+acc"],
["ve",40,"La saga Crepúsculo: Amanecer. Parte 2",2012,"Bill Condon",0,"rom+cf"],
["ve",41,"El gran dictador",1940,"Charles Chaplin",0,"com+his"],
["ve",42,"Venom",2018,"Ruben Fleischer",0,"acc+cf"],
["ve",43,"Robin Hood",2010,"Ridley Scott",0,"acc+his"],
["ve",44,"El libro de Eli",2010,"Albert y Allen Hughes",0,"acc+cf"],
["ve",45,"Anaconda",1997,"Luis Llosa",0,"mie+acc"],
["ve",46,"Scott Pilgrim contra el mundo",2010,"Edgar Wright",0,"com+acc+rom"],
["ve",47,"Las brujas",2020,"Robert Zemeckis",0,"cf+com"],
["ve",48,"De-mentes criminales",2016,"Jared Hess",0,"com+cri"],
["ve",49,"El coleccionista de huesos",1999,"Phillip Noyce",0,"mie+cri"],
["ve",50,"Crueles intenciones",1999,"Roger Kumble",0,"dra+rom"],
["ve",51,"Speed: Máxima potencia",1994,"Jan de Bont",2,"acc"],
["ve",52,"El inocente",2011,"Brad Furman",0,"cri+mie"],
["ve",53,"Juegos salvajes",1998,"John McNaughton",0,"mie+cri"],
["ve",54,"Van Helsing",2004,"Stephen Sommers",0,"acc+mie+cf"],
["ve",55,"Minority Report",2002,"Steven Spielberg",0,"cf+acc"],
["ve",56,"La casa del reloj en la pared",2018,"Eli Roth",0,"cf+mie+com"],
["ve",57,"L.A. Confidential",1997,"Curtis Hanson",2,"cri"],
["ve",58,"Donde viven los monstruos",2009,"Spike Jonze",0,"cf+dra"],
["ve",59,"A.I. Inteligencia artificial",2001,"Steven Spielberg",0,"cf+dra"],
["ve",60,"León: El profesional",1994,"Luc Besson",0,"acc+cri+dra"],
["ve",61,"Mi amigo el gigante",2016,"Steven Spielberg",0,"fam+cf"],
["ve",62,"Río salvaje",1994,"Curtis Hanson",0,"acc+mie"],
["ve",63,"Crash",2004,"Paul Haggis",3,"dra"],
["ve",64,"Jurassic World: El reino caído",2018,"J. A. Bayona",0,"acc+cf"],
["ve",65,"Annabelle",2014,"John R. Leonetti",0,"mie"],
["ve",66,"Contagio",2011,"Steven Soderbergh",0,"mie+dra"],
["ve",67,"Air Force One",1997,"Wolfgang Petersen",0,"acc"],
["ve",68,"El gigante de hierro",1999,"Brad Bird",0,"fam+ani+cf"],
["ve",69,"28 días después",2002,"Danny Boyle",0,"mie+cf"],
["ve",70,"Guerra Mundial Z",2013,"Marc Forster",0,"acc+mie+cf"],
["ve",71,"Resident Evil",2002,"Paul W. S. Anderson",0,"acc+mie+cf"],
["ve",72,"Harry el Sucio",1971,"Don Siegel",0,"cri+acc"],
["ve",73,"El llanero solitario",2013,"Gore Verbinski",0,"acc+com"],
["ve",74,"Diamante de sangre",2006,"Edward Zwick",0,"acc+dra"],
["ve",75,"Los siete magníficos",2016,"Antoine Fuqua",0,"acc"],
["ve",76,"El hombre de California",1992,"Les Mayfield",0,"com"],
["ve",77,"Historia de un matrimonio",2019,"Noah Baumbach",1,"dra"],
["ve",78,"Los odiosos ocho",2015,"Quentin Tarantino",1,"acc+mie"],
["ve",79,"Nueve semanas y media",1986,"Adrian Lyne",0,"rom+dra"],
["ve",80,"Atrápame si puedes",2002,"Steven Spielberg",0,"cri+com+dra"],
["ve",81,"El diario de Bridget Jones",2001,"Sharon Maguire",0,"com+rom"],
["ve",82,"¡Qué bello es vivir!",1946,"Frank Capra",0,"dra+cf"],
["ve",83,"El último samurái",2003,"Edward Zwick",0,"his+acc+dra"],
["ve",84,"Brave (Indomable)",2012,"Mark Andrews, Brenda Chapman, Steve Purcell",1,"fam+ani+acc"],
["ve",85,"Cazafantasmas 2",1989,"Ivan Reitman",0,"fam+com+cf"],
["ve",86,"Gran Torino",2008,"Clint Eastwood",0,"dra"],
["ve",87,"Anarchy: La noche de las bestias (La purga)",2014,"James DeMonaco",0,"mie+acc"],
["ve",88,"Teen Wolf (De pelo en pecho)",1985,"Rod Daniel",0,"com+cf"],
["ve",89,"Paranormal Activity",2007,"Oren Peli",0,"mie"],
["ve",90,"John Wick: Otro día para matar",2014,"Chad Stahelski, David Leitch",0,"acc"],
["ve",91,"El gran hotel Budapest",2014,"Wes Anderson",4,"com+cri"],
["ve",92,"Los reyes del verano",2013,"Jordan Vogt-Roberts",0,"com+dra"],
["ve",93,"Le llaman Bodhi",1991,"Kathryn Bigelow",0,"acc+cri"],
["ve",94,"American Psycho",2000,"Mary Harron",0,"mie+cri"],
["ve",95,"Lawrence de Arabia",1962,"David Lean",7,"his+dra"],
["ve",96,"Star Wars: El despertar de la Fuerza",2015,"J. J. Abrams",0,"cf+acc"],
["ve",97,"Star Wars III: La venganza de los Sith",2005,"George Lucas",0,"cf+acc"],
["ve",98,"Erin Brockovich",2000,"Steven Soderbergh",1,"dra"],
["ve",99,"Django desencadenado",2012,"Quentin Tarantino",2,"acc+dra"],
["ve",100,"Dueños de la calle",2008,"David Ayer",0,"cri+acc"],
["ve",101,"Los blancos no la saben meter",1992,"Ron Shelton",0,"com"],
["ve",102,"Apocalypto",2006,"Mel Gibson",0,"acc+his"],
["ve",103,"Shrek 2",2004,"Andrew Adamson, Kelly Asbury, Conrad Vernon",0,"fam+ani+com"],
["ve",104,"Dos rubias de pelo en pecho",2004,"Keenen Ivory Wayans",0,"com"],
["ve",105,"Estoy hecho un animal",2001,"Luke Greenfield",0,"com"],
["ve",106,"Kung Fu Panda",2008,"Mark Osborne, John Stevenson",0,"fam+ani+com"],
["ve",107,"Steve Jobs",2015,"Danny Boyle",0,"dra"],
["ve",108,"Jennifer's Body",2009,"Karyn Kusama",0,"mie+com"],
["ve",109,"Lara Croft: Tomb Raider",2001,"Simon West",0,"acc"],
["ve",110,"Falsas apariencias",2000,"Jonathan Lynn",0,"com+cri"],
["ve",111,"Ballerina",2016,"Éric Warin, Éric Summer",0,"fam+ani+mus"],
["ve",112,"Studio 54",1998,"Mark Christopher",0,"mus+dra"],
["ve",113,"Hotel Transilvania",2012,"Genndy Tartakovsky",0,"fam+ani+com"],
["ve",114,"Jurassic Park: El mundo perdido",1997,"Steven Spielberg",0,"acc+cf"],
["ve",115,"Star Wars I: La amenaza fantasma",1999,"George Lucas",0,"fam+cf+acc"],
["ve",116,"El día de mañana",2004,"Roland Emmerich",0,"acc+cf"],
["ve",117,"Footloose",1984,"Herbert Ross",0,"mus+dra+rom"],
["ve",118,"Wild Wild West",1999,"Barry Sonnenfeld",0,"acc+com+cf"],
["ve",119,"The Fighter",2010,"David O. Russell",2,"dra"],
["ve",120,"El hombre de la máscara de hierro",1998,"Randall Wallace",0,"acc+his"],
["ve",121,"Wonder",2017,"Stephen Chbosky",0,"fam+dra"],
["ve",122,"Hasta el último hombre",2016,"Mel Gibson",2,"his+dra"],
["ve",123,"Traffic",2000,"Steven Soderbergh",4,"cri+dra"],
["ve",124,"Dunkerque",2017,"Christopher Nolan",3,"his+acc"],
["ve",125,"El bosque",2004,"M. Night Shyamalan",0,"mie"],
["ve",126,"Los hermanos Sisters",2018,"Jacques Audiard",0,"acc+dra+com"],
["ve",127,"Cuatro bodas y un funeral",1994,"Mike Newell",0,"rom+com"],
["ve",128,"El lado bueno de las cosas",2012,"David O. Russell",1,"rom+com+dra"],
["ro",1,"Cocktail",1988,"Roger Donaldson",0,"rom+dra"],
["ro",2,"Top Gun",1986,"Tony Scott",1,"acc+rom"],
["ro",3,"Hitch",2005,"Andy Tennant",0,"rom+com"],
["ro",4,"La momia",1999,"Stephen Sommers",0,"acc+cf"],
["ro",5,"Este chico es un demonio",1990,"Dennis Dugan",0,"com"],
["ro",6,"Daniel el travieso",1993,"Nick Castle",0,"fam+com"],
["ro",7,"Cars",2006,"John Lasseter",0,"fam+ani+com"],
["ro",8,"Monstruos, S.A.",2001,"Pete Docter, Lee Unkrich, David Silverman",1,"fam+ani+com"],
["ro",9,"El hobbit: Un viaje inesperado",2012,"Peter Jackson",0,"cf+acc"],
["ro",10,"Shrek",2001,"Andrew Adamson, Vicky Jenson",1,"fam+ani+com"],
["ro",11,"Del revés",2015,"Pete Docter, Ronaldo del Carmen",1,"fam+ani+com"],
["ro",12,"Cariño, he encogido a los niños",1989,"Joe Johnston",0,"fam+com+cf"],
["ro",13,"Doctor Dolittle",1998,"Betty Thomas",0,"com"],
["ro",14,"Misión imposible",1996,"Brian De Palma",0,"acc"],
["ro",15,"Ángeles y demonios",2009,"Ron Howard",0,"mie+acc"],
["ro",16,"El código Da Vinci",2006,"Ron Howard",0,"mie"],
["ro",17,"Fiebre del sábado noche",1977,"John Badham",0,"mus+dra"],
["ro",18,"¿Quién engañó a Roger Rabbit?",1988,"Robert Zemeckis",3,"ani+com+cri"],
["ro",19,"Todo incluido",2009,"Peter Billingsley",0,"com"],
["ro",20,"La isla",2005,"Michael Bay",0,"cf+acc"],
["ro",21,"Fast and Furious: A todo gas",2001,"Rob Cohen",0,"acc+cri"],
["ro",22,"Trainspotting",1996,"Danny Boyle",0,"dra+com"],
["ro",23,"Transformers",2007,"Michael Bay",0,"acc+cf"],
["ro",24,"Océanos de fuego",2004,"Joe Johnston",0,"acc+dra"],
["ro",25,"Infierno blanco",2011,"Joe Carnahan",0,"acc+mie+dra"],
["ro",26,"Al diablo con el diablo",2000,"Harold Ramis",0,"com+cf+rom"],
["ro",27,"Hancock",2008,"Peter Berg",0,"acc+cf+com"],
["ro",28,"Match Point",2005,"Woody Allen",0,"mie+dra+rom"],
["ro",29,"Invictus",2009,"Clint Eastwood",0,"dra+his"],
["ro",30,"El fugitivo",1993,"Andrew Davis",1,"acc+mie"],
["ro",31,"Algunos hombres buenos",1992,"Rob Reiner",0,"dra"],
["ro",32,"Separados",2006,"Peyton Reed",0,"com+rom"],
["ro",33,"La leyenda del Zorro",2005,"Martin Campbell",0,"acc+com"],
["ro",34,"Taxi Driver",1976,"Martin Scorsese",0,"dra+cri"],
["ro",35,"Philadelphia",1993,"Jonathan Demme",2,"dra"],
["ro",36,"El cabo del miedo",1991,"Martin Scorsese",0,"mie"],
["ro",37,"El último gran héroe",1993,"John McTiernan",0,"acc+com+cf"],
["ro",38,"El quinto elemento",1997,"Luc Besson",0,"cf+acc"],
["ro",39,"Marte",2015,"Ridley Scott",0,"cf+dra"],
["ro",40,"Interstellar",2014,"Christopher Nolan",1,"cf+dra"],
["ro",41,"Everest",2015,"Baltasar Kormákur",0,"dra+acc"],
["ro",42,"En el corazón del mar",2015,"Ron Howard",0,"acc+his+dra"],
["ro",43,"Passengers",2016,"Morten Tyldum",0,"cf+rom"],
["ro",44,"Las crónicas de Narnia: El león, la bruja y el armario",2005,"Andrew Adamson",1,"fam+cf+acc"],
["ro",45,"Charlie y la fábrica de chocolate",2005,"Tim Burton",0,"fam+cf+com"],
["ro",46,"Matilda",1996,"Danny DeVito",0,"fam+com+cf"],
["ro",47,"Dos policías rebeldes",1995,"Michael Bay",0,"acc+com"],
["ro",48,"El último mohicano",1992,"Michael Mann",1,"his+acc+rom"],
["ro",49,"Triple X",2002,"Rob Cohen",0,"acc"],
["ro",50,"Los Vengadores",2012,"Joss Whedon",0,"acc+cf"],
["ro",51,"Los Cuatro Fantásticos",2005,"Tim Story",0,"acc+cf"],
["ro",52,"Up",2009,"Pete Docter, Bob Peterson",2,"fam+ani+acc"],
["ro",53,"Troya",2004,"Wolfgang Petersen",0,"his+acc"],
["ro",54,"Muñeco diabólico",1988,"Tom Holland",0,"mie"],
["ro",55,"Scream: Vigila quién llama",1996,"Wes Craven",0,"mie"],
["ro",56,"Pocahontas",1995,"Mike Gabriel, Eric Goldberg",2,"fam+ani+mus"],
["ro",57,"Pesadilla en Elm Street",1984,"Wes Craven",0,"mie"],
["ro",58,"Agárralo como puedas",1988,"David Zucker",0,"com+cri"],
["ro",59,"El orfanato",2007,"J. A. Bayona",0,"mie+dra"],
["ro",60,"Los otros",2001,"Alejandro Amenábar",0,"mie"],
["ro",61,"Una pareja de tres",2008,"David Frankel",0,"com+dra"],
["ro",62,"Como Dios",2003,"Tom Shadyac",0,"com+cf"],
["ro",63,"Mad Max: Salvajes de autopista",1979,"George Miller",0,"acc+cf"],
["ro",64,"Blade",1998,"Stephen Norrington",0,"acc+mie+cf"],
["ro",65,"Mentiras arriesgadas",1994,"James Cameron",0,"acc+com"],
["ro",66,"Arma letal",1987,"Richard Donner",0,"acc+cri"],
["ro",67,"Spider-Man",2002,"Sam Raimi",0,"acc+cf"],
["ro",68,"La pasión de Cristo",2004,"Mel Gibson",0,"dra+his"],
["ro",69,"San Andreas",2015,"Brad Peyton",0,"acc"],
["ro",70,"¿Conoces a Joe Black?",1998,"Martin Brest",0,"rom+dra+cf"],
["ro",71,"Señales",2002,"M. Night Shyamalan",0,"mie+cf"],
["ro",72,"Dumbo",1941,"Ben Sharpsteen",1,"fam+ani"],
["ro",73,"El libro de la selva",1967,"Wolfgang Reitherman",0,"fam+ani+mus"],
["ro",74,"El desafío",1997,"Lee Tamahori",0,"acc+mie"],
["ro",75,"Frozen",2013,"Chris Buck, Jennifer Lee",2,"fam+ani+mus"],
["ro",76,"Saw",2004,"James Wan",0,"mie"],
["ro",77,"Los increíbles",2004,"Brad Bird",2,"fam+ani+acc"],
["ro",78,"El protegido",2000,"M. Night Shyamalan",0,"mie+cf+dra"],
["ro",79,"Iron Man",2008,"Jon Favreau",0,"acc+cf"],
["ro",80,"Bambi",1942,"David Hand",0,"fam+ani"],
["ro",81,"Godzilla",1998,"Roland Emmerich",0,"acc+cf"],
["ro",82,"Alien, el octavo pasajero",1979,"Ridley Scott",1,"mie+cf"],
["ro",83,"Yo, robot",2004,"Alex Proyas",0,"cf+acc"],
["ro",84,"Los intocables de Eliot Ness",1987,"Brian De Palma",1,"cri+his"],
["ro",85,"El golpe",1973,"George Roy Hill",7,"cri+com"],
["ro",86,"Ted",2012,"Seth MacFarlane",0,"com"],
["ro",87,"Los mercenarios",2010,"Sylvester Stallone",0,"acc"],
["ro",88,"Hércules",1997,"John Musker, Ron Clements",0,"fam+ani+mus"],
["ro",89,"Madagascar",2005,"Eric Darnell, Tom McGrath",0,"fam+ani+com"],
["ro",90,"Venganza",2008,"Pierre Morel",0,"acc+cri"],
["ro",91,"Cómo acabar con tu jefe",2011,"Seth Gordon",0,"com+cri"],
["ro",92,"Hot Shots! La madre de todos los desmadres",1991,"Jim Abrahams",0,"com"],
["ro",93,"Casablanca",1942,"Michael Curtiz",3,"rom+dra+his"],
["ro",94,"127 horas",2010,"Danny Boyle",0,"dra"],
["ro",95,"Enterrado",2010,"Rodrigo Cortés",0,"mie"],
["ro",96,"Lo que el viento se llevó",1939,"Victor Fleming, George Cukor, Sam Wood",8,"rom+his+dra"],
["ro",97,"Shakespeare in Love",1998,"John Madden",7,"rom+com+his"],
["ro",98,"Hulk",2003,"Ang Lee",0,"acc+cf"],
["ro",99,"Cocodrilo Dundee",1986,"Peter Faiman",0,"com+acc+rom"],
["ro",100,"Australia",2008,"Baz Luhrmann",0,"rom+acc+his"],
["ro",101,"Entrevista con el vampiro",1994,"Neil Jordan",0,"mie+dra"],
["ro",102,"Ocho apellidos vascos",2014,"Emilio Martínez-Lázaro",0,"com+rom"],
["ro",103,"Evolution",2001,"Ivan Reitman",0,"com+cf"],
["ro",104,"Desafío total",1990,"Paul Verhoeven",0,"cf+acc"],
["ro",105,"Brokeback Mountain",2005,"Ang Lee",3,"rom+dra"],
["ro",106,"Maverick",1994,"Richard Donner",0,"com+acc"],
["ro",107,"Cantando bajo la lluvia",1952,"Stanley Donen, Gene Kelly",0,"fam+mus+com"],
["ro",108,"Novia a la fuga",1999,"Garry Marshall",0,"rom+com"],
["ro",109,"12 monos",1995,"Terry Gilliam",0,"cf+mie"],
["ro",110,"Malditos bastardos",2009,"Quentin Tarantino",1,"his+acc"],
["ro",111,"Pequeños guerreros",1998,"Joe Dante",0,"acc+cf+com"],
["ro",112,"Seis días y siete noches",1998,"Ivan Reitman",0,"rom+com+acc"],
["ro",113,"Deep Blue Sea",1999,"Renny Harlin",0,"mie+acc"],
["ro",114,"La máscara",1994,"Chuck Russell",0,"com+cf"],
["ro",115,"Cold Mountain",2003,"Anthony Minghella",1,"rom+dra+his"],
["ro",116,"Gravity",2013,"Alfonso Cuarón",7,"cf+dra"],
["ro",117,"John Q",2002,"Nick Cassavetes",0,"dra"],
["ro",118,"Pompeya",2014,"Paul W. S. Anderson",0,"his+acc"],
["ro",119,"Corazones de acero",2014,"David Ayer",0,"his+acc"],
["ro",120,"Deadpool",2016,"Tim Miller",0,"acc+com"],
["ro",121,"Sr. y Sra. Smith",2005,"Doug Liman",0,"acc+com+rom"],
["ro",122,"Blade Runner",1982,"Ridley Scott",0,"cf"],
["ro",123,"Última llamada",2002,"Joel Schumacher",0,"mie"],
["ro",124,"Pactar con el diablo",1997,"Taylor Hackford",0,"mie+dra"],
["ro",125,"El francotirador",2014,"Clint Eastwood",1,"his+dra"],
["ro",126,"Los juegos del hambre",2012,"Gary Ross",0,"cf+acc"],
["ro",127,"The Mexican",2001,"Gore Verbinski",0,"com+cri"],
["ro",128,"Training Day (Día de entrenamiento)",2001,"Antoine Fuqua",1,"cri+dra"],
["in",1,"Toy Story 2",1999,"John Lasseter, Lee Unkrich, Ash Brannon",0,"fam+ani+com"],
["in",2,"Blancanieves y los siete enanitos",1937,"David Hand",0,"fam+ani+mus"],
["in",3,"Paddington",2014,"Paul King",0,"fam+com+acc"],
["in",4,"Mi vecino Totoro",1988,"Hayao Miyazaki",0,"fam+ani+cf"],
["in",5,"Cómo entrenar a tu dragón",2010,"Chris Sanders, Dean DeBlois",0,"fam+ani+acc"],
["in",6,"Gru, mi villano favorito",2010,"Pierre Coffin, Chris Renaud",0,"fam+ani+com"],
["in",7,"La bella durmiente",1959,"Clyde Geronimi",0,"fam+ani+cf"],
["in",8,"Las aventuras de Tadeo Jones",2012,"Enrique Gato",0,"fam+ani+acc"],
["in",9,"Ratatouille",2007,"Brad Bird",1,"fam+ani+com"],
["in",10,"Sonrisas y lágrimas",1965,"Robert Wise",5,"fam+mus+dra"],
["in",11,"Lilo & Stitch",2002,"Chris Sanders, Dean DeBlois",0,"fam+ani+com"],
["in",12,"El príncipe de Egipto",1998,"Brenda Chapman, Steve Hickner, Simon Wells",1,"fam+ani+mus"],
["in",13,"Hook (El capitán Garfio)",1991,"Steven Spielberg",0,"fam+acc+cf"],
["in",14,"Zootrópolis",2016,"Byron Howard, Rich Moore",1,"fam+ani+com"],
["in",15,"Babe, el cerdito valiente",1995,"Chris Noonan",1,"fam+com+dra"],
["in",16,"Los aristogatos",1970,"Wolfgang Reitherman",0,"fam+ani+mus"],
["in",17,"Ponyo en el acantilado",2008,"Hayao Miyazaki",0,"fam+ani+cf"],
["in",18,"Del revés 2 (Inside Out 2)",2024,"Kelsey Mann",0,"fam+ani+com"],
["in",19,"Mulán",1998,"Tony Bancroft, Barry Cook",0,"fam+ani+acc"],
["in",20,"Minions",2015,"Pierre Coffin, Kyle Balda",0,"fam+ani+com"],
["in",21,"Harry Potter y la cámara secreta",2002,"Chris Columbus",0,"fam+cf+acc"],
["in",22,"Pinocho",1940,"Ben Sharpsteen, Hamilton Luske",2,"fam+ani+mus"],
["in",23,"Robot salvaje",2024,"Chris Sanders",0,"fam+ani+cf"],
["in",24,"Klaus",2019,"Sergio Pablos",0,"fam+ani+com"],
["in",25,"Peter Pan",1953,"Clyde Geronimi, Wilfred Jackson, Hamilton Luske",0,"fam+ani+acc"],
["in",26,"Toy Story 3",2010,"Lee Unkrich",2,"fam+ani+com"],
["in",27,"Evasión en la granja",2000,"Peter Lord, Nick Park",0,"fam+ani+com"],
["in",28,"Un mundo de fantasía",1971,"Mel Stuart",0,"fam+cf+mus"],
["in",29,"Encanto",2021,"Jared Bush, Byron Howard",1,"fam+ani+mus"],
["in",30,"Spirit: El corcel indomable",2002,"Kelly Asbury, Lorna Cook",0,"fam+ani+acc"],
["in",31,"101 dálmatas",1961,"Clyde Geronimi, Hamilton Luske, Wolfgang Reitherman",0,"fam+ani+com"],
["in",32,"¡Canta!",2016,"Garth Jennings",0,"fam+ani+mus"],
["in",33,"Los increíbles 2",2018,"Brad Bird",0,"fam+ani+acc"],
["in",34,"Solo en casa 2: Perdido en Nueva York",1992,"Chris Columbus",0,"fam+com"],
["in",35,"Nicky, la aprendiz de bruja",1989,"Hayao Miyazaki",0,"fam+ani+cf"],
["in",36,"Robin Hood",1973,"Wolfgang Reitherman",0,"fam+ani+acc"],
["in",37,"Vaiana",2016,"John Musker, Ron Clements",0,"fam+ani+mus"],
["in",38,"Atrapa la bandera",2015,"Enrique Gato",0,"fam+ani+acc"],
["in",39,"Elf",2003,"Jon Favreau",0,"fam+com"],
["in",40,"Bichos: Una aventura en miniatura",1998,"John Lasseter, Andrew Stanton",0,"fam+ani+com"],
["in",41,"El gato con botas: El último deseo",2022,"Joel Crawford",0,"fam+ani+acc"],
["in",42,"Cenicienta",1950,"Clyde Geronimi, Wilfred Jackson, Hamilton Luske",0,"fam+ani+rom"],
["in",43,"Super Mario Bros.: La película",2023,"Aaron Horvath, Michael Jelenic",0,"fam+ani+acc"],
["in",44,"Paddington 2",2017,"Paul King",0,"fam+com+acc"],
["in",45,"Wallace & Gromit: La maldición de las verduras",2005,"Nick Park, Steve Box",1,"fam+ani+com"],
["in",46,"El jorobado de Notre Dame",1996,"Gary Trousdale, Kirk Wise",0,"fam+ani+mus"],
["in",47,"Buscando a Dory",2016,"Andrew Stanton, Angus MacLane",0,"fam+ani+com"],
["in",48,"Los Croods",2013,"Kirk DeMicco, Chris Sanders",0,"fam+ani+com"],
["in",49,"Planet 51",2009,"Jorge Blanco",0,"fam+ani+cf"],
["in",50,"Chitty Chitty Bang Bang",1968,"Ken Hughes",0,"fam+mus+cf"],
["in",51,"La dama y el vagabundo",1955,"Clyde Geronimi, Wilfred Jackson, Hamilton Luske",0,"fam+ani+rom"],
["in",52,"Frozen II",2019,"Chris Buck, Jennifer Lee",0,"fam+ani+mus"],
["in",53,"Mascotas",2016,"Chris Renaud",0,"fam+ani+com"],
["in",54,"El castillo ambulante",2004,"Hayao Miyazaki",0,"fam+ani+cf"],
["in",55,"¡Liberad a Willy!",1993,"Simon Wincer",0,"fam+dra+acc"],
["in",56,"Monstruos University",2013,"Dan Scanlon",0,"fam+ani+com"],
["in",57,"Fievel y el nuevo mundo",1986,"Don Bluth",0,"fam+ani+acc"],
["in",58,"El emperador y sus locuras",2000,"Mark Dindal",0,"fam+ani+com"],
["in",59,"Happy Feet: Rompiendo el hielo",2006,"George Miller",1,"fam+ani+mus"],
["in",60,"La invención de Hugo",2011,"Martin Scorsese",5,"fam+acc+dra"],
["in",61,"Merlín el encantador",1963,"Wolfgang Reitherman",0,"fam+ani+cf"],
["in",62,"Toy Story 4",2019,"Josh Cooley",1,"fam+ani+com"],
["in",63,"Las guerreras K-pop",2025,"Maggie Kang, Chris Appelhans",2,"fam+ani+mus"],
["in",64,"Tú a Boston y yo a California",1998,"Nancy Meyers",0,"fam+com"],
["in",65,"Alicia en el país de las maravillas",1951,"Clyde Geronimi, Wilfred Jackson, Hamilton Luske",0,"fam+ani+cf"],
["in",66,"Cómo entrenar a tu dragón 2",2014,"Dean DeBlois",0,"fam+ani+acc"],
["in",67,"Zipi y Zape y el club de la canica",2013,"Oskar Santos",0,"fam+acc+com"],
["in",68,"Luca",2021,"Enrico Casarosa",0,"fam+ani+cf"],
["in",69,"Stuart Little",1999,"Rob Minkoff",0,"fam+com"],
["in",70,"Los rescatadores",1977,"Wolfgang Reitherman, John Lounsbery, Art Stevens",0,"fam+ani+acc"],
["in",71,"Big Hero 6",2014,"Don Hall, Chris Williams",1,"fam+ani+acc"],
["in",72,"Río",2011,"Carlos Saldanha",0,"fam+ani+com"],
["in",73,"Kung Fu Panda 2",2011,"Jennifer Yuh Nelson",0,"fam+ani+acc"],
["in",74,"En busca del valle encantado",1988,"Don Bluth",0,"fam+ani+acc"],
["in",75,"Tiana y el sapo",2009,"John Musker, Ron Clements",0,"fam+ani+mus"],
["in",76,"Soul",2020,"Pete Docter, Kemp Powers",2,"fam+ani+mus"],
["in",77,"La bruja novata",1971,"Robert Stevenson",1,"fam+cf+mus"],
["in",78,"Gru 2, mi villano favorito",2013,"Pierre Coffin, Chris Renaud",0,"fam+ani+com"],
["in",79,"Arrietty y el mundo de los diminutos",2010,"Hiromasa Yonebayashi",0,"fam+ani+cf"],
["in",80,"Bob Esponja: La película",2004,"Stephen Hillenburg",0,"fam+ani+com"],
["in",81,"Tod y Toby",1981,"Ted Berman, Richard Rich, Art Stevens",0,"fam+ani+dra"],
["in",82,"Vaiana 2",2024,"David G. Derrick Jr., Jason Hand, Dana Ledoux Miller",0,"fam+ani+mus"],
["in",83,"Spy Kids",2001,"Robert Rodriguez",0,"fam+acc+com"],
["in",84,"Trolls",2016,"Mike Mitchell",0,"fam+ani+mus"],
["in",85,"Polar Express",2004,"Robert Zemeckis",0,"fam+ani+cf"],
["in",86,"Hermano oso",2003,"Aaron Blaise, Robert Walker",0,"fam+ani+acc"],
["in",87,"Red",2022,"Domee Shi",0,"fam+ani+com"],
["in",88,"Tadeo Jones 2: El secreto del rey Midas",2017,"Enrique Gato, David Alonso",0,"fam+ani+acc"],
["in",89,"Encantada: La historia de Giselle",2007,"Kevin Lima",0,"fam+com+mus"],
["in",90,"Lluvia de albóndigas",2009,"Phil Lord, Christopher Miller",0,"fam+ani+com"],
["in",91,"Anastasia",1997,"Don Bluth, Gary Goldman",0,"fam+ani+mus"],
["in",92,"Elemental",2023,"Peter Sohn",0,"fam+ani+rom"],
["in",93,"Ice Age 3: El origen de los dinosaurios",2009,"Carlos Saldanha, Mike Thurmeier",0,"fam+ani+com"],
["in",94,"El planeta del tesoro",2002,"John Musker, Ron Clements",0,"fam+ani+acc"],
["in",95,"Ice Age 2: El deshielo",2006,"Carlos Saldanha",0,"fam+ani+com"],
["in",96,"La oveja Shaun: La película",2015,"Mark Burton, Richard Starzak",0,"fam+ani+com"],
["in",97,"Padre no hay más que uno",2019,"Santiago Segura",0,"fam+com"],
["in",98,"Raya y el último dragón",2021,"Don Hall, Carlos López Estrada",0,"fam+ani+acc"],
["in",99,"El bebé jefazo",2017,"Tom McGrath",0,"fam+ani+com"],
["in",100,"Pedro y el dragón Elliot",1977,"Don Chaffey",0,"fam+cf+mus"],
["in",101,"Las aventuras de Tintín: El secreto del unicornio",2011,"Steven Spielberg",0,"fam+ani+acc"],
["in",102,"Onward",2020,"Dan Scanlon",0,"fam+ani+cf"],
["in",103,"¡Rompe Ralph!",2012,"Rich Moore",0,"fam+ani+com"],
["in",104,"Alvin y las ardillas",2007,"Tim Hill",0,"fam+com+mus"],
["in",105,"Flow, un mundo que salvar",2024,"Gints Zilbalodis",1,"fam+ani+acc"],
["in",106,"Oliver y su pandilla",1988,"George Scribner",0,"fam+ani+mus"],
["in",107,"La LEGO película",2014,"Phil Lord, Christopher Miller",0,"fam+ani+com"],
["in",108,"Siempre a tu lado, Hachiko",2009,"Lasse Hallström",0,"fam+dra"],
["in",109,"Bolt",2008,"Chris Williams, Byron Howard",0,"fam+ani+acc"],
["in",110,"Madagascar 2",2008,"Eric Darnell, Tom McGrath",0,"fam+ani+com"],
["in",111,"El regreso de Mary Poppins",2018,"Rob Marshall",0,"fam+mus+cf"],
["in",112,"Wish: El poder de los deseos",2023,"Chris Buck, Fawn Veerasunthorn",0,"fam+ani+mus"],
["in",113,"Olé, el viaje de Ferdinand",2017,"Carlos Saldanha",0,"fam+ani+com"],
["in",114,"La isla de Nim",2008,"Jennifer Flackett, Mark Levin",0,"fam+acc"],
["in",115,"Atlantis: El imperio perdido",2001,"Gary Trousdale, Kirk Wise",0,"fam+ani+acc"],
["in",116,"Minions: El origen de Gru",2022,"Kyle Balda",0,"fam+ani+com"],
["in",117,"Flubber y el profesor chiflado",1997,"Les Mayfield",0,"fam+com+cf"],
["in",118,"Tadeo Jones 3: La tabla esmeralda",2022,"Enrique Gato",0,"fam+ani+acc"],
["in",119,"Los Pitufos",2011,"Raja Gosnell",0,"fam+com+cf"],
["in",120,"El gato con botas",2011,"Chris Miller",0,"fam+ani+acc"],
["in",121,"Ralph rompe Internet",2018,"Rich Moore, Phil Johnston",0,"fam+ani+com"],
["in",122,"Las vacaciones de Mr. Bean",2007,"Steve Bendelack",0,"fam+com"],
["in",123,"Pokémon: Detective Pikachu",2019,"Rob Letterman",0,"fam+acc+com"],
["in",124,"La niñera mágica",2005,"Kirk Jones",0,"fam+com+cf"],
["in",125,"Paddington: Aventura en la selva",2024,"Dougal Wilson",0,"fam+acc+com"],
["in",126,"Garfield: La película",2004,"Peter Hewitt",0,"fam+com"],
["in",127,"Zootrópolis 2",2025,"Jared Bush, Byron Howard",0,"fam+ani+com"],
["in",128,"Toy Story 5",2026,"Andrew Stanton",0,"fam+ani+com"],
["nu",1,"Nomadland",2020,"Chloé Zhao",3,"dra"],
["nu",2,"El hombre invisible",2020,"Leigh Whannell",0,"mie+cf"],
["nu",3,"Padre no hay más que uno 2: La llegada de la suegra",2020,"Santiago Segura",0,"fam+com"],
["nu",4,"Bad Boys for Life",2020,"Adil El Arbi, Bilall Fallah",0,"acc+com+cri"],
["nu",5,"El padre",2020,"Florian Zeller",2,"dra"],
["nu",6,"Sonic: La película",2020,"Jeff Fowler",0,"fam+acc+com"],
["nu",7,"Adú",2020,"Salvador Calvo",0,"dra"],
["nu",8,"Una joven prometedora",2020,"Emerald Fennell",1,"mie+dra+cri"],
["nu",9,"Wonder Woman 1984",2020,"Patty Jenkins",0,"acc+cf"],
["nu",10,"Malasaña 32",2020,"Albert Pintó",0,"mie"],
["nu",11,"Otra ronda",2020,"Thomas Vinterberg",1,"dra+com"],
["nu",12,"Enola Holmes",2020,"Harry Bradbeer",0,"acc+cri+com"],
["nu",13,"Hasta el cielo",2020,"Daniel Calparsoro",0,"cri+acc"],
["nu",14,"Dune",2021,"Denis Villeneuve",6,"cf+acc"],
["nu",15,"El buen patrón",2021,"Fernando León de Aranoa",0,"com+dra"],
["nu",16,"Spider-Man: No Way Home",2021,"Jon Watts",0,"acc+cf+com"],
["nu",17,"CODA: Los sonidos del silencio",2021,"Sian Heder",3,"dra+com+mus"],
["nu",18,"Cazafantasmas: Más allá",2021,"Jason Reitman",0,"fam+com+cf"],
["nu",19,"Sin tiempo para morir",2021,"Cary Joji Fukunaga",1,"acc"],
["nu",20,"Madres paralelas",2021,"Pedro Almodóvar",0,"dra"],
["nu",21,"Free Guy",2021,"Shawn Levy",0,"com+acc+cf"],
["nu",22,"El poder del perro",2021,"Jane Campion",1,"dra"],
["nu",23,"Maixabel",2021,"Icíar Bollaín",0,"dra"],
["nu",24,"Cruella",2021,"Craig Gillespie",1,"com+cri"],
["nu",25,"No mires arriba",2021,"Adam McKay",0,"com+cf"],
["nu",26,"El método Williams",2021,"Reinaldo Marcus Green",1,"dra"],
["nu",27,"Jungle Cruise",2021,"Jaume Collet-Serra",0,"fam+acc+com"],
["nu",28,"La casa Gucci",2021,"Ridley Scott",0,"dra+cri"],
["nu",29,"Belfast",2021,"Kenneth Branagh",1,"dra+his"],
["nu",30,"Alerta roja",2021,"Rawson Marshall Thurber",0,"acc+com"],
["nu",31,"Top Gun: Maverick",2022,"Joseph Kosinski",1,"acc"],
["nu",32,"The Batman",2022,"Matt Reeves",0,"acc+cri"],
["nu",33,"Todo a la vez en todas partes",2022,"Daniel Kwan, Daniel Scheinert",7,"cf+com+acc"],
["nu",34,"As bestas",2022,"Rodrigo Sorogoyen",0,"dra+mie"],
["nu",35,"Jurassic World: Dominion",2022,"Colin Trevorrow",0,"acc+cf"],
["nu",36,"Sin novedad en el frente",2022,"Edward Berger",4,"his+dra"],
["nu",37,"Smile",2022,"Parker Finn",0,"mie"],
["nu",38,"Elvis",2022,"Baz Luhrmann",0,"mus+dra"],
["nu",39,"Ciudad perdida",2022,"Aaron y Adam Nee",0,"com+acc+rom"],
["nu",40,"La ballena",2022,"Darren Aronofsky",2,"dra"],
["nu",41,"Bullet Train",2022,"David Leitch",0,"acc+com"],
["nu",42,"Los renglones torcidos de Dios",2022,"Oriol Paulo",0,"mie+dra"],
["nu",43,"Nop",2022,"Jordan Peele",0,"mie+cf"],
["nu",44,"Almas en pena de Inisherin",2022,"Martin McDonagh",0,"dra+com"],
["nu",45,"Uncharted",2022,"Ruben Fleischer",0,"acc"],
["nu",46,"Barbarian",2022,"Zach Cregger",0,"mie"],
["nu",47,"Viaje al paraíso",2022,"Ol Parker",0,"rom+com"],
["nu",48,"El menú",2022,"Mark Mylod",0,"mie+com"],
["nu",49,"Los Fabelman",2022,"Steven Spielberg",0,"dra"],
["nu",50,"Puñales por la espalda: El misterio de Glass Onion",2022,"Rian Johnson",0,"cri+com"],
["nu",51,"Avatar: El sentido del agua",2022,"James Cameron",1,"cf+acc"],
["nu",52,"Oppenheimer",2023,"Christopher Nolan",7,"his+dra"],
["nu",53,"Barbie",2023,"Greta Gerwig",1,"com+cf"],
["nu",54,"John Wick 4",2023,"Chad Stahelski",0,"acc"],
["nu",55,"La sociedad de la nieve",2023,"J. A. Bayona",0,"dra+his"],
["nu",56,"Misión imposible: Sentencia mortal. Parte 1",2023,"Christopher McQuarrie",0,"acc"],
["nu",57,"Pobres criaturas",2023,"Yorgos Lanthimos",4,"cf+com+dra"],
["nu",58,"Campeonex",2023,"Javier Fesser",0,"com+dra"],
["nu",59,"Anatomía de una caída",2023,"Justine Triet",1,"dra+cri"],
["nu",60,"Guardianes de la galaxia Vol. 3",2023,"James Gunn",0,"cf+acc+com"],
["nu",61,"Los asesinos de la luna",2023,"Martin Scorsese",0,"cri+his+dra"],
["nu",62,"Five Nights at Freddy's",2023,"Emma Tammi",0,"mie"],
["nu",63,"Cerrar los ojos",2023,"Víctor Erice",0,"dra"],
["nu",64,"Indiana Jones y el dial del destino",2023,"James Mangold",0,"acc"],
["nu",65,"La zona de interés",2023,"Jonathan Glazer",2,"his+dra"],
["nu",66,"Wonka",2023,"Paul King",0,"fam+mus+cf"],
["nu",67,"El maestro que prometió el mar",2023,"Patricia Font",0,"dra+his"],
["nu",68,"Saltburn",2023,"Emerald Fennell",0,"dra+mie"],
["nu",69,"Háblame",2023,"Danny y Michael Philippou",0,"mie"],
["nu",70,"Los que se quedan",2023,"Alexander Payne",1,"dra+com"],
["nu",71,"Cualquiera menos tú",2023,"Will Gluck",0,"rom+com"],
["nu",72,"Vidas pasadas",2023,"Celine Song",0,"rom+dra"],
["nu",73,"Dungeons & Dragons: Honor entre ladrones",2023,"John Francis Daley, Jonathan Goldstein",0,"acc+cf+com"],
["nu",74,"Culpa mía",2023,"Domingo González",0,"rom+dra"],
["nu",75,"Dune: Parte dos",2024,"Denis Villeneuve",2,"cf+acc"],
["nu",76,"Deadpool y Lobezno",2024,"Shawn Levy",0,"acc+com+cf"],
["nu",77,"La infiltrada",2024,"Arantxa Echevarría",0,"cri+mie+dra"],
["nu",78,"Gladiator II",2024,"Ridley Scott",0,"acc+his"],
["nu",79,"Anora",2024,"Sean Baker",5,"dra+com+rom"],
["nu",80,"La sustancia",2024,"Coralie Fargeat",1,"mie+cf"],
["nu",81,"Wicked",2024,"Jon M. Chu",2,"fam+mus+cf"],
["nu",82,"El 47",2024,"Marcel Barrena",0,"dra+his"],
["nu",83,"Civil War",2024,"Alex Garland",0,"acc+dra"],
["nu",84,"Cónclave",2024,"Edward Berger",1,"mie+dra"],
["nu",85,"Bitelchús Bitelchús",2024,"Tim Burton",0,"com+cf+mie"],
["nu",86,"Rivales",2024,"Luca Guadagnino",0,"dra+rom"],
["nu",87,"Alien: Romulus",2024,"Fede Álvarez",0,"mie+cf"],
["nu",88,"The Brutalist",2024,"Brady Corbet",3,"dra+his"],
["nu",89,"El especialista",2024,"David Leitch",0,"acc+com+rom"],
["nu",90,"La habitación de al lado",2024,"Pedro Almodóvar",0,"dra"],
["nu",91,"Twisters",2024,"Lee Isaac Chung",0,"acc"],
["nu",92,"Emilia Pérez",2024,"Jacques Audiard",2,"mus+cri+dra"],
["nu",93,"Furiosa: De la saga Mad Max",2024,"George Miller",0,"acc+cf"],
["nu",94,"Casa en llamas",2024,"Dani de la Orden",0,"com+dra"],
["nu",95,"Romper el círculo",2024,"Justin Baldoni",0,"rom+dra"],
["nu",96,"Nosferatu",2024,"Robert Eggers",0,"mie"],
["nu",97,"Joker: Folie à Deux",2024,"Todd Phillips",0,"dra+mus+cri"],
["nu",98,"Una batalla tras otra",2025,"Paul Thomas Anderson",6,"acc+com+dra"],
["nu",99,"Lilo y Stitch",2025,"Dean Fleischer Camp",0,"fam+com+cf"],
["nu",100,"Los pecadores",2025,"Ryan Coogler",4,"mie+mus"],
["nu",101,"Jurassic World: El renacer",2025,"Gareth Edwards",0,"acc+cf"],
["nu",102,"Sirât",2025,"Oliver Laxe",0,"dra"],
["nu",103,"Superman",2025,"James Gunn",0,"acc+cf"],
["nu",104,"Valor sentimental",2025,"Joachim Trier",1,"dra"],
["nu",105,"Hamnet",2025,"Chloé Zhao",1,"dra+his"],
["nu",106,"Misión imposible: Sentencia final",2025,"Christopher McQuarrie",0,"acc"],
["nu",107,"Los domingos",2025,"Alauda Ruiz de Azúa",0,"dra"],
["nu",108,"Weapons",2025,"Zach Cregger",1,"mie"],
["nu",109,"Cómo entrenar a tu dragón",2025,"Dean DeBlois",0,"fam+acc+cf"],
["nu",110,"F1: La película",2025,"Joseph Kosinski",1,"acc+dra"],
["nu",111,"El cautivo",2025,"Alejandro Amenábar",0,"his+dra"],
["nu",112,"Expediente Warren: El último rito",2025,"Michael Chaves",0,"mie"],
["nu",113,"Frankenstein",2025,"Guillermo del Toro",3,"cf+mie+dra"],
["nu",114,"Los 4 Fantásticos: Primeros pasos",2025,"Matt Shakman",0,"acc+cf"],
["nu",115,"28 años después",2025,"Danny Boyle",0,"mie+cf"],
["nu",116,"Wicked: Parte II",2025,"Jon M. Chu",0,"fam+mus+cf"],
["nu",117,"Avatar: Fuego y ceniza",2025,"James Cameron",1,"cf+acc"],
["nu",118,"La asistenta",2025,"Paul Feig",0,"mie"],
["nu",119,"Torrente presidente",2026,"Santiago Segura",0,"com+cri"],
["nu",120,"Cumbres borrascosas",2026,"Emerald Fennell",0,"rom+dra"],
["nu",121,"Proyecto Salvación",2026,"Phil Lord, Christopher Miller",0,"cf+com+dra"],
["nu",122,"Michael",2026,"Antoine Fuqua",0,"mus+dra"],
["nu",123,"El diablo viste de Prada 2",2026,"David Frankel",0,"com"],
["nu",124,"The Mandalorian y Grogu",2026,"Jon Favreau",0,"cf+acc"],
["nu",125,"El día de la revelación",2026,"Steven Spielberg",0,"cf+mie"],
["nu",126,"La Odisea",2026,"Christopher Nolan",0,"acc+cf"],
["nu",127,"Spider-Man: Brand New Day",2026,"Destin Daniel Cretton",0,"acc+cf"],
["nu",128,"La bola negra",2026,"Javier Calvo, Javier Ambrossi",0,"dra+his+rom"],
["gr",1,"Con faldas y a lo loco",1959,"Billy Wilder",1,"com+cri+rom"],
["gr",2,"Terminator",1984,"James Cameron",0,"acc+cf"],
["gr",3,"El diablo viste de Prada",2006,"David Frankel",0,"com+dra"],
["gr",4,"Vértigo (De entre los muertos)",1958,"Alfred Hitchcock",0,"mie+rom"],
["gr",5,"Regreso al futuro II",1989,"Robert Zemeckis",0,"fam+cf+com"],
["gr",6,"Intocable",2011,"Olivier Nakache, Éric Toledano",0,"com+dra"],
["gr",7,"El exorcista",1973,"William Friedkin",2,"mie"],
["gr",8,"Desayuno con diamantes",1961,"Blake Edwards",2,"rom+com"],
["gr",9,"El señor de los anillos: La comunidad del anillo",2001,"Peter Jackson",4,"cf+acc"],
["gr",10,"Thelma y Louise",1991,"Ridley Scott",1,"dra+cri+acc"],
["gr",11,"Star Wars VI: El retorno del Jedi",1983,"Richard Marquand",0,"fam+cf+acc"],
["gr",12,"Tiempos modernos",1936,"Charles Chaplin",0,"fam+com"],
["gr",13,"Perdida",2014,"David Fincher",0,"mie+cri"],
["gr",14,"Señora Doubtfire, papá de por vida",1993,"Chris Columbus",1,"fam+com"],
["gr",15,"Doctor Zhivago",1965,"David Lean",5,"rom+dra+his"],
["gr",16,"Kill Bill: Volumen 2",2004,"Quentin Tarantino",0,"acc+cri"],
["gr",17,"Aterriza como puedas",1980,"Jim Abrahams, David Zucker, Jerry Zucker",0,"com"],
["gr",18,"Vacaciones en Roma",1953,"William Wyler",3,"rom+com"],
["gr",19,"Batman",1989,"Tim Burton",1,"acc+cf"],
["gr",20,"Amélie",2001,"Jean-Pierre Jeunet",0,"rom+com"],
["gr",21,"Los diez mandamientos",1956,"Cecil B. DeMille",1,"his+dra"],
["gr",22,"La noche de Halloween",1978,"John Carpenter",0,"mie"],
["gr",23,"Bajo la misma estrella",2014,"Josh Boone",0,"rom+dra"],
["gr",24,"Heat",1995,"Michael Mann",0,"cri+acc"],
["gr",25,"El club de los cinco",1985,"John Hughes",0,"com+dra"],
["gr",26,"West Side Story",1961,"Robert Wise, Jerome Robbins",10,"mus+rom+dra"],
["gr",27,"Harry Potter y el prisionero de Azkaban",2004,"Alfonso Cuarón",0,"fam+cf+acc"],
["gr",28,"Sin perdón",1992,"Clint Eastwood",4,"acc+dra"],
["gr",29,"Ciudadano Kane",1941,"Orson Welles",1,"dra"],
["gr",30,"El gran showman",2017,"Michael Gracey",0,"fam+mus+dra"],
["gr",31,"Indiana Jones y el templo maldito",1984,"Steven Spielberg",1,"acc"],
["gr",32,"Memento",2000,"Christopher Nolan",0,"mie+cri"],
["gr",33,"La ventana indiscreta",1954,"Alfred Hitchcock",0,"mie+cri"],
["gr",34,"Sister Act (Una monja de cuidado)",1992,"Emile Ardolino",0,"com+mus"],
["gr",35,"Kramer contra Kramer",1979,"Robert Benton",5,"dra"],
["gr",36,"Skyfall",2012,"Sam Mendes",2,"acc"],
["gr",37,"Cinema Paradiso",1988,"Giuseppe Tornatore",1,"dra+rom"],
["gr",38,"Los pájaros",1963,"Alfred Hitchcock",0,"mie"],
["gr",39,"Spider-Man 2",2004,"Sam Raimi",1,"acc+cf"],
["gr",40,"Memorias de África",1985,"Sydney Pollack",7,"rom+dra"],
["gr",41,"El jovencito Frankenstein",1974,"Mel Brooks",0,"com+cf"],
["gr",42,"Black Panther",2018,"Ryan Coogler",3,"acc+cf"],
["gr",43,"El puente sobre el río Kwai",1957,"David Lean",7,"his+dra"],
["gr",44,"Algo para recordar",1993,"Nora Ephron",0,"rom+com"],
["gr",45,"El caso Bourne",2002,"Doug Liman",0,"acc"],
["gr",46,"Rocky IV",1985,"Sylvester Stallone",0,"dra+acc"],
["gr",47,"La semilla del diablo",1968,"Roman Polanski",1,"mie"],
["gr",48,"Los chicos del coro",2004,"Christophe Barratier",0,"dra+mus"],
["gr",49,"Bailando con lobos",1990,"Kevin Costner",7,"dra+acc+his"],
["gr",50,"Espartaco",1960,"Stanley Kubrick",4,"his+acc+dra"],
["gr",51,"Aliens: El regreso",1986,"James Cameron",2,"cf+acc+mie"],
["gr",52,"Orgullo y prejuicio",2005,"Joe Wright",0,"rom+dra"],
["gr",53,"Superman",1978,"Richard Donner",0,"fam+acc+cf"],
["gr",54,"Misery",1990,"Rob Reiner",1,"mie"],
["gr",55,"El apartamento",1960,"Billy Wilder",5,"com+rom+dra"],
["gr",56,"Piratas del Caribe: El cofre del hombre muerto",2006,"Gore Verbinski",1,"acc+cf+com"],
["gr",57,"Cuenta conmigo",1986,"Rob Reiner",0,"dra+acc"],
["gr",58,"Expediente Warren: The Conjuring",2013,"James Wan",0,"mie"],
["gr",59,"My Fair Lady",1964,"George Cukor",8,"fam+mus+com"],
["gr",60,"Tigre y dragón",2000,"Ang Lee",4,"acc+rom"],
["gr",61,"Fuga de Alcatraz",1979,"Don Siegel",0,"dra+cri"],
["gr",62,"La boda de mi mejor amigo",1997,"P. J. Hogan",0,"rom+com"],
["gr",63,"Los siete samuráis",1954,"Akira Kurosawa",0,"acc+his+dra"],
["gr",64,"Batman Begins",2005,"Christopher Nolan",0,"acc+cf"],
["gr",65,"Flashdance",1983,"Adrian Lyne",1,"mus+rom+dra"],
["gr",66,"El padrino: Parte III",1990,"Francis Ford Coppola",0,"cri+dra"],
["gr",67,"Pequeña Miss Sunshine",2006,"Jonathan Dayton, Valerie Faris",2,"com+dra"],
["gr",68,"Solo ante el peligro",1952,"Fred Zinnemann",4,"acc+dra"],
["gr",69,"Bitelchús",1988,"Tim Burton",1,"com+cf+mie"],
["gr",70,"Los miserables",2012,"Tom Hooper",3,"mus+dra+his"],
["gr",71,"La gran evasión",1963,"John Sturges",0,"his+acc"],
["gr",72,"Mentiroso compulsivo",1997,"Tom Shadyac",0,"com"],
["gr",73,"El hundimiento",2004,"Oliver Hirschbiegel",0,"his+dra"],
["gr",74,"Dentro del laberinto",1986,"Jim Henson",0,"fam+cf+mus"],
["gr",75,"Rebelde sin causa",1955,"Nicholas Ray",0,"dra"],
["gr",76,"La vida de Pi",2012,"Ang Lee",4,"acc+dra+cf"],
["gr",77,"Platoon",1986,"Oliver Stone",4,"his+dra"],
["gr",78,"Tomates verdes fritos",1991,"Jon Avnet",0,"dra"],
["gr",79,"Oldboy",2003,"Park Chan-wook",0,"cri+mie"],
["gr",80,"Cabaret",1972,"Bob Fosse",8,"mus+dra"],
["gr",81,"El caballero oscuro: La leyenda renace",2012,"Christopher Nolan",0,"acc+cri"],
["gr",82,"Doce hombres sin piedad",1957,"Sidney Lumet",0,"dra+cri"],
["gr",83,"Todo en un día",1986,"John Hughes",0,"com"],
["gr",84,"La familia Addams",1991,"Barry Sonnenfeld",0,"com+cf"],
["gr",85,"El truco final (El prestigio)",2006,"Christopher Nolan",0,"mie+cf+dra"],
["gr",86,"Hasta que llegó su hora",1968,"Sergio Leone",0,"acc+dra"],
["gr",87,"Yo antes de ti",2016,"Thea Sharrock",0,"rom+dra"],
["gr",88,"Carros de fuego",1981,"Hugh Hudson",4,"dra+his"],
["gr",89,"La profecía",1976,"Richard Donner",1,"mie"],
["gr",90,"Star Wars II: El ataque de los clones",2002,"George Lucas",0,"fam+cf+acc"],
["gr",91,"La tentación vive arriba",1955,"Billy Wilder",0,"com+rom"],
["gr",92,"El guardaespaldas",1992,"Mick Jackson",0,"rom+acc+mus"],
["gr",93,"12 años de esclavitud",2013,"Steve McQueen",3,"dra+his"],
["gr",94,"Los caballeros de la mesa cuadrada y sus locos seguidores",1975,"Terry Gilliam, Terry Jones",0,"com"],
["gr",95,"El nombre de la rosa",1986,"Jean-Jacques Annaud",0,"mie+his+cri"],
["gr",96,"Good Bye, Lenin!",2003,"Wolfgang Becker",0,"com+dra"],
["gr",97,"Con la muerte en los talones",1959,"Alfred Hitchcock",0,"mie+acc"],
["gr",98,"Regreso al futuro III",1990,"Robert Zemeckis",0,"fam+cf+acc"],
["gr",99,"Un lugar tranquilo",2018,"John Krasinski",0,"mie+cf"],
["gr",100,"Oficial y caballero",1982,"Taylor Hackford",2,"rom+dra"],
["gr",101,"Cleopatra",1963,"Joseph L. Mankiewicz",4,"his+dra+rom"],
["gr",102,"Full Monty",1997,"Peter Cattaneo",1,"com+dra"],
["gr",103,"¡Olvídate de mí!",2004,"Michel Gondry",1,"rom+cf+dra"],
["gr",104,"El cazador",1978,"Michael Cimino",5,"dra+his"],
["gr",105,"Atracción fatal",1987,"Adrian Lyne",0,"mie+dra"],
["gr",106,"Harry Potter y el cáliz de fuego",2005,"Mike Newell",0,"cf+acc"],
["gr",107,"El graduado",1967,"Mike Nichols",1,"com+dra+rom"],
["gr",108,"La máscara del Zorro",1998,"Martin Campbell",0,"acc+com+rom"],
["gr",109,"Birdman o (La inesperada virtud de la ignorancia)",2014,"Alejandro González Iñárritu",4,"com+dra"],
["gr",110,"Carrie",1976,"Brian De Palma",0,"mie"],
["gr",111,"El submarino",1981,"Wolfgang Petersen",0,"his+dra"],
["gr",112,"50 primeras citas",2004,"Peter Segal",0,"rom+com"],
["gr",113,"El hombre tranquilo",1952,"John Ford",2,"rom+com+dra"],
["gr",114,"Robin Hood, príncipe de los ladrones",1991,"Kevin Reynolds",0,"acc+rom"],
["gr",115,"The Artist",2011,"Michel Hazanavicius",5,"rom+com+dra"],
["gr",116,"Granujas a todo ritmo",1980,"John Landis",0,"com+mus"],
["gr",117,"Destino final",2000,"James Wong",0,"mie"],
["gr",118,"El planeta de los simios",1968,"Franklin J. Schaffner",0,"cf+acc"],
["gr",119,"Mujercitas",2019,"Greta Gerwig",1,"dra+rom"],
["gr",120,"Jungla de cristal: La venganza",1995,"John McTiernan",0,"acc"],
["gr",121,"La vida de los otros",2006,"Florian Henckel von Donnersmarck",1,"dra+his"],
["gr",122,"Hair",1979,"Miloš Forman",0,"mus+dra"],
["gr",123,"Billy Elliot (Quiero bailar)",2000,"Stephen Daldry",0,"dra+mus"],
["gr",124,"El proyecto de la bruja de Blair",1999,"Daniel Myrick, Eduardo Sánchez",0,"mie"],
["gr",125,"El gran Gatsby",2013,"Baz Luhrmann",2,"dra+rom"],
["gr",126,"Posdata: Te quiero",2007,"Richard LaGravenese",0,"rom+dra+com"],
["gr",127,"La teoría del todo",2014,"James Marsh",1,"dra+rom"],
["gr",128,"El niño con el pijama de rayas",2008,"Mark Herman",0,"dra+his"],
["es",1,"¡Bienvenido, Mister Marshall!",1953,"Luis García Berlanga",0,"fam+com"],
["es",2,"Celda 211",2009,"Daniel Monzón",0,"cri+acc+dra"],
["es",3,"Mujeres al borde de un ataque de nervios",1988,"Pedro Almodóvar",0,"com"],
["es",4,"Ocho apellidos catalanes",2015,"Emilio Martínez-Lázaro",0,"com+rom"],
["es",5,"El laberinto del fauno",2006,"Guillermo del Toro",3,"cf+dra+his"],
["es",6,"Los santos inocentes",1984,"Mario Camus",0,"dra"],
["es",7,"Torrente 2: Misión en Marbella",2001,"Santiago Segura",0,"com+acc"],
["es",8,"Abre los ojos",1997,"Alejandro Amenábar",0,"cf+mie+rom"],
["es",9,"La gran familia",1962,"Fernando Palacios",0,"fam+com"],
["es",10,"[REC]",2007,"Jaume Balagueró, Paco Plaza",0,"mie"],
["es",11,"Belle Époque",1992,"Fernando Trueba",1,"com+rom"],
["es",12,"El reino",2018,"Rodrigo Sorogoyen",0,"cri+dra"],
["es",13,"Manolito Gafotas",1999,"Miguel Albaladejo",0,"fam+com"],
["es",14,"Volver",2006,"Pedro Almodóvar",0,"dra+com"],
["es",15,"Tres metros sobre el cielo",2010,"Fernando González Molina",0,"rom+dra"],
["es",16,"El hoyo",2019,"Galder Gaztelu-Urrutia",0,"cf+mie"],
["es",17,"Plácido",1961,"Luis García Berlanga",0,"com+dra"],
["es",18,"La isla mínima",2014,"Alberto Rodríguez",0,"cri+mie"],
["es",19,"El día de la bestia",1995,"Álex de la Iglesia",0,"com+mie"],
["es",20,"Mar adentro",2004,"Alejandro Amenábar",1,"dra"],
["es",21,"Atraco a las tres",1962,"José María Forqué",0,"com+cri"],
["es",22,"Kiki, el amor se hace",2016,"Paco León",0,"com+rom"],
["es",23,"Tesis",1996,"Alejandro Amenábar",0,"mie"],
["es",24,"La ciudad no es para mí",1966,"Pedro Lazaga",0,"fam+com"],
["es",25,"Un monstruo viene a verme",2016,"J. A. Bayona",0,"dra+cf"],
["es",26,"Airbag",1997,"Juanma Bajo Ulloa",0,"com+acc"],
["es",27,"El espíritu de la colmena",1973,"Víctor Erice",0,"dra"],
["es",28,"Primos",2011,"Daniel Sánchez Arévalo",0,"com"],
["es",29,"Todo sobre mi madre",1999,"Pedro Almodóvar",1,"dra"],
["es",30,"¡A todo tren! Destino Asturias",2021,"Santiago Segura",0,"fam+com"],
["es",31,"Las bicicletas son para el verano",1984,"Jaime Chávarri",0,"dra+his+com"],
["es",32,"Contratiempo",2016,"Oriol Paulo",0,"mie+cri"],
["es",33,"El verdugo",1963,"Luis García Berlanga",0,"com+dra"],
["es",34,"Perfectos desconocidos",2017,"Álex de la Iglesia",0,"com+dra"],
["es",35,"Los lunes al sol",2002,"Fernando León de Aranoa",0,"dra+com"],
["es",36,"Marcelino, pan y vino",1955,"Ladislao Vajda",0,"fam+dra"],
["es",37,"Ágora",2009,"Alejandro Amenábar",0,"his+dra"],
["es",38,"Amanece, que no es poco",1989,"José Luis Cuerda",0,"com"],
["es",39,"Superlópez",2018,"Javier Ruiz Caldera",0,"fam+com+acc"],
["es",40,"Lucía y el sexo",2001,"Julio Medem",0,"rom+dra"],
["es",41,"¿Quién puede matar a un niño?",1976,"Narciso Ibáñez Serrador",0,"mie"],
["es",42,"Padre no hay más que uno 4: Campanas de boda",2024,"Santiago Segura",0,"fam+com"],
["es",43,"La niña de tus ojos",1998,"Fernando Trueba",0,"com+his"],
["es",44,"El cuerpo",2012,"Oriol Paulo",0,"mie+cri"],
["es",45,"Cría cuervos",1976,"Carlos Saura",0,"dra"],
["es",46,"Mamá o papá",2021,"Dani de la Orden",0,"com"],
["es",47,"Hable con ella",2002,"Pedro Almodóvar",1,"dra"],
["es",48,"Las brujas de Zugarramurdi",2013,"Álex de la Iglesia",0,"com+mie+cf"],
["es",49,"Sor Citroën",1967,"Pedro Lazaga",0,"fam+com"],
["es",50,"Que Dios nos perdone",2016,"Rodrigo Sorogoyen",0,"cri+mie"],
["es",51,"El otro lado de la cama",2002,"Emilio Martínez-Lázaro",0,"com+mus+rom"],
["es",52,"Volver a empezar",1982,"José Luis Garci",1,"dra+rom"],
["es",53,"La gran aventura de Mortadelo y Filemón",2003,"Javier Fesser",0,"fam+com+acc"],
["es",54,"Truman",2015,"Cesc Gay",0,"dra+com"],
["es",55,"¡Ay, Carmela!",1990,"Carlos Saura",0,"com+dra+his"],
["es",56,"Verónica",2017,"Paco Plaza",0,"mie"],
["es",57,"El viaje a ninguna parte",1986,"Fernando Fernán Gómez",0,"dra+com"],
["es",58,"Operación Camarón",2021,"Carlos Therón",0,"com+cri"],
["es",59,"Jamón, jamón",1992,"Bigas Luna",0,"rom+dra+com"],
["es",60,"Dolor y gloria",2019,"Pedro Almodóvar",0,"dra"],
["es",61,"El espinazo del diablo",2001,"Guillermo del Toro",0,"mie+his"],
["es",62,"Lo dejo cuando quiera",2019,"Carlos Therón",0,"com+cri"],
["es",63,"La vaquilla",1985,"Luis García Berlanga",0,"com+his"],
["es",64,"Palmeras en la nieve",2015,"Fernando González Molina",0,"rom+dra+his"],
["es",65,"No desearás al vecino del quinto",1970,"Ramón Fernández",0,"com"],
["es",66,"El Niño",2014,"Daniel Monzón",0,"acc+cri"],
["es",67,"Te doy mis ojos",2003,"Icíar Bollaín",0,"dra"],
["es",68,"Los amantes del Círculo Polar",1998,"Julio Medem",0,"rom+dra"],
["es",69,"Tarde para la ira",2016,"Raúl Arévalo",0,"cri+dra"],
["es",70,"Viridiana",1961,"Luis Buñuel",0,"dra"],
["es",71,"Toc Toc",2017,"Vicente Villanueva",0,"com"],
["es",72,"La lengua de las mariposas",1999,"José Luis Cuerda",0,"dra+his"],
["es",73,"Odio el verano",2024,"Fer García-Ruiz",0,"com"],
["es",74,"Acción mutante",1993,"Álex de la Iglesia",0,"cf+com+acc"],
["es",75,"Camino",2008,"Javier Fesser",0,"dra"],
["es",76,"La escopeta nacional",1978,"Luis García Berlanga",0,"com"],
["es",77,"Mientras dure la guerra",2019,"Alejandro Amenábar",0,"his+dra"],
["es",78,"Fuga de cerebros",2009,"Fernando González Molina",0,"com"],
["es",79,"El último cuplé",1957,"Juan de Orduña",0,"mus+dra+rom"],
["es",80,"Blancanieves",2012,"Pablo Berger",0,"dra+cf"],
["es",81,"Vente a Alemania, Pepe",1971,"Pedro Lazaga",0,"com"],
["es",82,"La trinchera infinita",2019,"Aitor Arregi, Jon Garaño, Jose Mari Goenaga",0,"his+dra"],
["es",83,"Días de fútbol",2003,"David Serrano",0,"com"],
["es",84,"El crimen de Cuenca",1980,"Pilar Miró",0,"dra+his+cri"],
["es",85,"Mientras duermes",2011,"Jaume Balagueró",0,"mie"],
["es",86,"Crimen ferpecto",2004,"Álex de la Iglesia",0,"com+cri"],
["es",87,"Tacones lejanos",1991,"Pedro Almodóvar",0,"dra+cri"],
["es",88,"Padre no hay más que uno 5: Nido repleto",2025,"Santiago Segura",0,"fam+com"],
["es",89,"El milagro de P. Tinto",1998,"Javier Fesser",0,"com+cf"],
["es",90,"Los cronocrímenes",2007,"Nacho Vigalondo",0,"cf+mie"],
["es",91,"Carmen",1983,"Carlos Saura",0,"mus+dra+rom"],
["es",92,"La llamada",2017,"Javier Calvo, Javier Ambrossi",0,"mus+com"],
["es",93,"El Bola",2000,"Achero Mañas",0,"dra"],
["es",94,"No habrá paz para los malvados",2011,"Enrique Urbizu",0,"cri"],
["es",95,"Amantes",1991,"Vicente Aranda",0,"rom+cri+dra"],
["es",96,"Modelo 77",2022,"Alberto Rodríguez",0,"cri+dra+his"],
["es",97,"Los bingueros",1979,"Mariano Ozores",0,"com"],
["es",98,"Tres bodas de más",2013,"Javier Ruiz Caldera",0,"com+rom"],
["es",99,"Días contados",1994,"Imanol Uribe",0,"dra+cri"],
["es",100,"El Lute: camina o revienta",1987,"Vicente Aranda",0,"cri+dra"],
["es",101,"Balada triste de trompeta",2010,"Álex de la Iglesia",0,"dra+com+mie"],
["es",102,"Alcarràs",2022,"Carla Simón",0,"dra"],
["es",103,"La comunidad",2000,"Álex de la Iglesia",0,"com+mie+cri"],
["es",104,"El perro del hortelano",1996,"Pilar Miró",0,"rom+com+his"],
["es",105,"Grupo 7",2012,"Alberto Rodríguez",0,"cri+acc"],
["es",106,"Planta 4ª",2003,"Antonio Mercero",0,"dra+com"],
["es",107,"Aquí llega Condemor, el pecador de la pradera",1996,"Álvaro Sáenz de Heredia",0,"com"],
["es",108,"La piel que habito",2011,"Pedro Almodóvar",0,"mie+dra"],
["es",109,"Los Tigres",2025,"Alberto Rodríguez",0,"dra+cri"],
["es",110,"Solas",1999,"Benito Zambrano",0,"dra"],
["es",111,"1898. Los últimos de Filipinas",2016,"Salvador Calvo",0,"his+dra"],
["es",112,"Que se mueran los feos",2010,"Nacho G. Velilla",0,"com+rom"],
["es",113,"La corte de Faraón",1985,"José Luis García Sánchez",0,"mus+com"],
["es",114,"Todos lo saben",2018,"Asghar Farhadi",0,"mie+dra"],
["es",115,"Barrio",1998,"Fernando León de Aranoa",0,"dra+com"],
["es",116,"Alatriste",2006,"Agustín Díaz Yanes",0,"his+acc"],
["es",117,"El bosque animado",1987,"José Luis Cuerda",0,"com+cf"],
["es",118,"Vivir es fácil con los ojos cerrados",2013,"David Trueba",0,"dra+com"],
["es",119,"El Lobo",2004,"Miguel Courtois",0,"cri+dra"],
["es",120,"Ahora o nunca",2015,"María Ripoll",0,"com+rom"],
["es",121,"Pa negre",2010,"Agustí Villaronga",0,"dra+his"],
["es",122,"El abuelo",1998,"José Luis Garci",0,"dra"],
["es",123,"Mari(dos)",2023,"Lucía Alemany",0,"com"],
["es",124,"Princesas",2005,"Fernando León de Aranoa",0,"dra"],
["es",125,"Las 13 rosas",2007,"Emilio Martínez-Lázaro",0,"his+dra"],
["es",126,"Tengo ganas de ti",2012,"Fernando González Molina",0,"rom+dra"],
["es",127,"La cena",2025,"Manuel Gómez Pereira",0,"com+his"],
["es",128,"Amarga Navidad",2026,"Pedro Almodóvar",0,"dra+com"],
["im",1,"Doctor Strange",2016,"Scott Derrickson",0,"acc+cf"],
["im",2,"Spider-Man: Un nuevo universo",2018,"Bob Persichetti, Peter Ramsey, Rodney Rothman",1,"ani+acc+cf"],
["im",3,"La princesa Mononoke",1997,"Hayao Miyazaki",0,"ani+acc+cf"],
["im",4,"Posesión infernal",1981,"Sam Raimi",0,"mie"],
["im",5,"Hereditary",2018,"Ari Aster",0,"mie+dra"],
["im",6,"Midsommar",2019,"Ari Aster",0,"mie+dra"],
["im",7,"Supersalidos",2007,"Greg Mottola",0,"com"],
["im",8,"Una pandilla de pelotas",2004,"Rawson Marshall Thurber",0,"com"],
["im",9,"Ex Machina",2014,"Alex Garland",1,"cf+dra"],
["im",10,"Rocketman",2019,"Dexter Fletcher",1,"mus+dra"],
["im",11,"El final de Oak Street",2026,"David Robert Mitchell",0,"cf+acc"],
["im",12,"Las brujas",1990,"Nicolas Roeg",0,"cf+com+mie"],
["im",13,"Risky Business",1983,"Paul Brickman",0,"com+rom"],
["im",14,"10 razones para odiarte",1999,"Gil Junger",0,"com+rom"],
["im",15,"Historias del Kronen",1995,"Montxo Armendáriz",0,"dra"],
["im",16,"Juno",2007,"Jason Reitman",1,"com+dra"],
["im",17,"Un día de furia",1993,"Joel Schumacher",0,"dra+cri"],
["im",18,"Los extraños",2008,"Bryan Bertino",0,"mie"],
["im",19,"Black Phone",2021,"Scott Derrickson",0,"mie"]
];

// Películas retiradas del juego (secuelas de sagas que ya tienen su primera película y las que Diego ha quitado). Siguen en PELICULAS para que
// los ids del ranking y las partidas guardadas no se rompan, pero no salen en ningún mazo ni en la clasificación.
// No cambies el número de ninguna carta. Para recuperar una, quita su id de esta lista.
const RETIRADAS = [
  "am009", // Pinocho (2019)
  "am026", // Cenicienta (2015)
  "am032", // La verdad duele (2015)
  "am124", // Blade Runner 2049 (2017)
  "es004", // Ocho apellidos catalanes (2015)
  "es007", // Torrente 2: Misión en Marbella (2001)
  "es042", // Padre no hay más que uno 4: Campanas de boda (2024)
  "es046", // Mamá o papá (2021)
  "es058", // Operación Camarón (2021)
  "es088", // Padre no hay más que uno 5: Nido repleto (2025)
  "es120", // Ahora o nunca (2015)
  "es123", // Mari(dos) (2023)
  "es126", // Tengo ganas de ti (2012)
  "gr005", // Regreso al futuro II (1989)
  "gr027", // Harry Potter y el prisionero de Azkaban (2004)
  "gr031", // Indiana Jones y el templo maldito (1984)
  "gr039", // Spider-Man 2 (2004)
  "gr046", // Rocky IV (1985)
  "gr051", // Aliens: El regreso (1986)
  "gr056", // Piratas del Caribe: El cofre del hombre muerto (2006)
  "gr066", // El padrino: Parte III (1990)
  "gr098", // Regreso al futuro III (1990)
  "gr106", // Harry Potter y el cáliz de fuego (2005)
  "in001", // Toy Story 2 (1999)
  "in021", // Harry Potter y la cámara secreta (2002)
  "in026", // Toy Story 3 (2010)
  "in033", // Los increíbles 2 (2018)
  "in034", // Solo en casa 2: Perdido en Nueva York (1992)
  "in041", // El gato con botas: El último deseo (2022)
  "in044", // Paddington 2 (2017)
  "in047", // Buscando a Dory (2016)
  "in052", // Frozen II (2019)
  "in062", // Toy Story 4 (2019)
  "in066", // Cómo entrenar a tu dragón 2 (2014)
  "in073", // Kung Fu Panda 2 (2011)
  "in078", // Gru 2, mi villano favorito (2013)
  "in082", // Vaiana 2 (2024)
  "in088", // Tadeo Jones 2: El secreto del rey Midas (2017)
  "in093", // Ice Age 3: El origen de los dinosaurios (2009)
  "in095", // Ice Age 2: El deshielo (2006)
  "in110", // Madagascar 2 (2008)
  "in111", // El regreso de Mary Poppins (2018)
  "in112", // Wish: El poder de los deseos (2023)
  "in114", // La isla de Nim (2008)
  "in116", // Minions: El origen de Gru (2022)
  "in118", // Tadeo Jones 3: La tabla esmeralda (2022)
  "in121", // Ralph rompe Internet (2018)
  "in125", // Paddington: Aventura en la selva (2024)
  "in127", // Zootrópolis 2 (2025)
  "in128", // Toy Story 5 (2026)
  "nu003", // Padre no hay más que uno 2: La llegada de la suegra (2020)
  "nu004", // Bad Boys for Life (2020)
  "nu009", // Wonder Woman 1984 (2020)
  "nu010", // Malasaña 32 (2020)
  "nu013", // Hasta el cielo (2020)
  "nu018", // Cazafantasmas: Más allá (2021)
  "nu035", // Jurassic World: Dominion (2022)
  "nu047", // Viaje al paraíso (2022)
  "nu050", // Puñales por la espalda: El misterio de Glass Onion (2022)
  "nu054", // John Wick 4 (2023)
  "nu056", // Misión imposible: Sentencia mortal. Parte 1 (2023)
  "nu058", // Campeonex (2023)
  "nu060", // Guardianes de la galaxia Vol. 3 (2023)
  "nu064", // Indiana Jones y el dial del destino (2023)
  "nu076", // Deadpool y Lobezno (2024)
  "nu078", // Gladiator II (2024)
  "nu085", // Bitelchús Bitelchús (2024)
  "nu087", // Alien: Romulus (2024)
  "nu097", // Joker: Folie à Deux (2024)
  "nu101", // Jurassic World: El renacer (2025)
  "nu106", // Misión imposible: Sentencia final (2025)
  "nu109", // Cómo entrenar a tu dragón (2025)
  "nu112", // Expediente Warren: El último rito (2025)
  "nu116", // Wicked: Parte II (2025)
  "nu117", // Avatar: Fuego y ceniza (2025)
  "nu119", // Torrente presidente (2026)
  "nu123", // El diablo viste de Prada 2 (2026)
  "nu127", // Spider-Man: Brand New Day (2026)
  "ve006", // Vengadores: Infinity War (2018)
  "ve038", // Los juegos del hambre: Sinsajo. Parte 2 (2015)
  "ve043", // Robin Hood (2010)
  "ve048", // De-mentes criminales (2016)
  "ve064", // Jurassic World: El reino caído (2018)
  "ve075", // Los siete magníficos (2016)
  "ve092", // Los reyes del verano (2013)
  "ve115" // Star Wars I: La amenaza fantasma (1999)
];

// Películas muy populares que no están en las series Azul y Rosa. Junto con esas dos series forman el «núcleo» de
// populares: en cada sorteo (batallas, Reto del día, mazos de Cartelera y Creativo) una popular sale el triple que
// una que no lo es (CORE_PESO en app.js). Las elige Diego.
const NUCLEO_EXTRA = [
  "gr009", // El Señor de los Anillos: La comunidad del anillo (2001)
  "am080", // El Señor de los Anillos: Las dos torres (2002)
  // Estrenos de 2017 a 2026 que Diego subió a populares (11 nov 2026)
  "nu120", // Cumbres borrascosas (2026)
  "nu125", // El día de la revelación (2026)
  "im011", // El final de Oak Street (2026)
  "nu126", // La Odisea (2026)
  "nu128", // La bola negra (2026)
  "nu121", // Proyecto Salvación (2026)
  "nu115", // 28 años después (2025)
  "nu110", // F1: La película (2025)
  "nu118", // La asistenta (2025)
  "in063", // Las guerreras K-pop (2025)
  "nu100", // Los pecadores (2025)
  "nu103", // Superman (2025)
  "nu098", // Una batalla tras otra (2025)
  "nu080", // La sustancia (2024)
  "in023", // Robot salvaje (2024)
  "nu081", // Wicked (2024)
  "nu053", // Barbie (2023)
  "nu073", // Dungeons & Dragons: Honor entre ladrones (2023)
  "in092", // Elemental (2023)
  "nu055", // La sociedad de la nieve (2023)
  "nu052", // Oppenheimer (2023)
  "in043", // Super Mario Bros.: La película (2023)
  "nu066", // Wonka (2023)
  "nu051", // Avatar: El sentido del agua (2022)
  "nu041", // Bullet Train (2022)
  "nu048", // El menú (2022)
  "nu037", // Smile (2022)
  "nu032", // The Batman (2022)
  "nu033", // Todo a la vez en todas partes (2022)
  "nu031", // Top Gun: Maverick (2022)
  "im019", // Black Phone (2021)
  "nu014", // Dune (2021)
  "in029", // Encanto (2021)
  "nu021", // Free Guy (2021)
  "nu025", // No mires arriba (2021)
  "in098", // Raya y el último dragón (2021)
  "es030", // ¡A todo tren! Destino Asturias (2021)
  "am037", // Greenland (2020)
  "in076", // Soul (2020)
  "am039", // Tenet (2020)
  "am045", // 1917 (2019)
  "am015", // Joker (2019)
  "am034", // Parásitos (2019)
  "am048", // Puñales por la espalda (2019)
  "am046", // The Gentlemen: Los señores de la mafia (2019)
  "am007", // Vengadores: Endgame (2019)
  "am035", // Érase una vez en… Hollywood (2019)
  "gr042", // Black Panther (2018)
  "am017", // Bohemian Rhapsody (2018)
  "am023", // Campeones (2018)
  "am001", // Ha nacido una estrella (2018)
  "ve056", // La casa del reloj en la pared (2018)
  "am041", // Ready Player One (2018)
  "gr099", // Un lugar tranquilo (2018)
  "am062", // Coco (2017)
  "ve124", // Dunkerque (2017)
  "gr030", // El gran showman (2017)
  "am003", // It (2017)
  "am050", // Jumanji: Bienvenidos a la jungla (2017)
  // Repaso de toda la colección (11 nov 2026): las que Diego marcó con «Subir»
  "am002", // Sin límites (2011)
  "am004", // Enredados (2010)
  "am005", // WALL·E (2008)
  "am006", // Apocalypse Now (1979)
  "am008", // Big Fish (2003)
  "am010", // Reservoir Dogs (1992)
  "am011", // El gran Lebowski (1998)
  "am012", // Solo los tontos se enamoran (1997)
  "am013", // ¿En qué piensan las mujeres? (2000)
  "am018", // Psicosis (1960)
  "am019", // La ciudad de las estrellas (La La Land) (2016)
  "am022", // Focus (2015)
  "am025", // El bueno, el feo y el malo (1966)
  "am027", // La red social (2010)
  "am028", // Cisne negro (2010)
  "am029", // Drive (2011)
  "am030", // La llegada (2016)
  "am033", // Déjame salir (2017)
  "am042", // Instinto básico (1992)
  "am043", // Infiltrados en clase (2012)
  "am044", // Múltiple (2016)
  "am051", // Whiplash (2014)
  "am052", // The Game (1997)
  "am054", // Alguien voló sobre el nido del cuco (1975)
  "am056", // El aviador (2004)
  "am057", // Drácula de Bram Stoker (1992)
  "am060", // Cara a cara (1997)
  "am064", // El vuelo del Fénix (2004)
  "am065", // Sospechosos habituales (1995)
  "am066", // El paciente inglés (1996)
  "am067", // El color del dinero (1986)
  "am068", // Camino a la perdición (2002)
  "am069", // La joya del Nilo (1985)
  "am072", // El patriota (2000)
  "am073", // Harry Potter y las reliquias de la muerte: Parte 2 (2011)
  "am074", // American Pie (1999)
  "am075", // Gangs of New York (2002)
  "am076", // El padrino: Parte II (1974)
  "am077", // 2001: Una odisea del espacio (1968)
  "am078", // Indiana Jones y la última cruzada (1989)
  "am081", // Star Wars V: El imperio contraataca (1980)
  "am084", // Cincuenta sombras de Grey (2015)
  "am085", // Depredador (1987)
  "am086", // Beethoven: Uno más de la familia (1992)
  "am087", // The Town: Ciudad de ladrones (2010)
  "am091", // Snatch: Cerdos y diamantes (2000)
  "am092", // Four Rooms (1995)
  "am093", // El Grinch (2000)
  "am096", // La guerra de los mundos (2005)
  "am098", // Donnie Brasco (1997)
  "am099", // Chicago (2002)
  "am100", // Siete años en el Tíbet (1997)
  "am102", // Tropic Thunder (2008)
  "am103", // RoboCop (1987)
  "am105", // Mystic River (2003)
  "am108", // Sleepers (1996)
  "am111", // El precio del poder (Scarface) (1983)
  "am112", // El bar Coyote (2000)
  "am113", // Uno de los nuestros (1990)
  "am114", // In Time (2011)
  "am117", // Rain Man (1988)
  "am119", // Encuentros en la tercera fase (1977)
  "am121", // Eternamente joven (1992)
  "am122", // La terminal (2004)
  "am123", // Ali (2001)
  "am125", // La delgada línea roja (1998)
  "am126", // No es país para viejos (2007)
  "am127", // Mamma Mia! (2008)
  "ve001", // Independence Day (1996)
  "ve002", // Munich (2005)
  "ve005", // Cuando éramos soldados (2002)
  "ve007", // Collateral (2004)
  "ve011", // Asesinos natos (1994)
  "ve012", // La princesa prometida (1987)
  "ve014", // Poltergeist (1982)
  "ve015", // Esta casa es una ruina (1986)
  "ve016", // La carretera (2009)
  "ve018", // La suerte de los Logan (2017)
  "ve020", // Cuando Harry encontró a Sally (1989)
  "ve021", // Master and Commander (2003)
  "ve023", // Toro salvaje (1980)
  "ve024", // Desperado (1995)
  "ve025", // Dos hombres y un destino (1969)
  "ve027", // My Girl (1991)
  "ve028", // Her (2013)
  "ve029", // Instinto (1999)
  "ve030", // Amor y otras drogas (2010)
  "ve031", // Érase una vez en América (1984)
  "ve034", // El efecto mariposa (2004)
  "ve036", // Mad Max: Furia en la carretera (2015)
  "ve037", // Casino (1995)
  "ve039", // Pitch Black (2000)
  "ve040", // La saga Crepúsculo: Amanecer. Parte 2 (2012)
  "ve042", // Venom (2018)
  "ve044", // El libro de Eli (2010)
  "ve047", // Las brujas (2020)
  "ve049", // El coleccionista de huesos (1999)
  "ve050", // Crueles intenciones (1999)
  "ve051", // Speed: Máxima potencia (1994)
  "ve052", // El inocente (2011)
  "ve053", // Juegos salvajes (1998)
  "ve054", // Van Helsing (2004)
  "ve055", // Minority Report (2002)
  "ve059", // A.I. Inteligencia artificial (2001)
  "ve060", // León: El profesional (1994)
  "ve061", // Mi amigo el gigante (2016)
  "ve062", // Río salvaje (1994)
  "ve063", // Crash (2004)
  "ve065", // Annabelle (2014)
  "ve066", // Contagio (2011)
  "ve067", // Air Force One (1997)
  "ve068", // El gigante de hierro (1999)
  "ve069", // 28 días después (2002)
  "ve070", // Guerra Mundial Z (2013)
  "ve071", // Resident Evil (2002)
  "ve072", // Harry el Sucio (1971)
  "ve074", // Diamante de sangre (2006)
  "ve076", // El hombre de California (1992)
  "ve079", // Nueve semanas y media (1986)
  "ve080", // Atrápame si puedes (2002)
  "ve081", // El diario de Bridget Jones (2001)
  "ve082", // ¡Qué bello es vivir! (1946)
  "ve083", // El último samurái (2003)
  "ve084", // Brave (Indomable) (2012)
  "ve085", // Cazafantasmas 2 (1989)
  "ve086", // Gran Torino (2008)
  "ve087", // Anarchy: La noche de las bestias (La purga) (2014)
  "ve088", // Teen Wolf (De pelo en pecho) (1985)
  "ve089", // Paranormal Activity (2007)
  "ve090", // John Wick: Otro día para matar (2014)
  "ve093", // Le llaman Bodhi (1991)
  "ve094", // American Psycho (2000)
  "ve096", // Star Wars: El despertar de la Fuerza (2015)
  "ve097", // Star Wars III: La venganza de los Sith (2005)
  "ve098", // Erin Brockovich (2000)
  "ve099", // Django desencadenado (2012)
  "ve100", // Dueños de la calle (2008)
  "ve101", // Los blancos no la saben meter (1992)
  "ve102", // Apocalypto (2006)
  "ve103", // Shrek 2 (2004)
  "ve109", // Lara Croft: Tomb Raider (2001)
  "ve110", // Falsas apariencias (2000)
  "ve111", // Ballerina (2016)
  "ve112", // Studio 54 (1998)
  "ve113", // Hotel Transilvania (2012)
  "ve114", // Jurassic Park: El mundo perdido (1997)
  "ve116", // El día de mañana (2004)
  "ve117", // Footloose (1984)
  "ve119", // The Fighter (2010)
  "ve120", // El hombre de la máscara de hierro (1998)
  "ve125", // El bosque (2004)
  "ve127", // Cuatro bodas y un funeral (1994)
  "ve128", // El lado bueno de las cosas (2012)
  "gr001", // Con faldas y a lo loco (1959)
  "gr002", // Terminator (1984)
  "gr003", // El diablo viste de Prada (2006)
  "gr007", // El exorcista (1973)
  "gr008", // Desayuno con diamantes (1961)
  "gr010", // Thelma y Louise (1991)
  "gr011", // Star Wars VI: El retorno del Jedi (1983)
  "gr013", // Perdida (2014)
  "gr016", // Kill Bill: Volumen 2 (2004)
  "gr017", // Aterriza como puedas (1980)
  "gr019", // Batman (1989)
  "gr020", // Amélie (2001)
  "gr024", // Heat (1995)
  "gr025", // El club de los cinco (1985)
  "gr026", // West Side Story (1961)
  "gr028", // Sin perdón (1992)
  "gr029", // Ciudadano Kane (1941)
  "gr032", // Memento (2000)
  "gr034", // Sister Act (Una monja de cuidado) (1992)
  "gr037", // Cinema Paradiso (1988)
  "gr038", // Los pájaros (1963)
  "gr040", // Memorias de África (1985)
  "gr043", // El puente sobre el río Kwai (1957)
  "gr044", // Algo para recordar (1993)
  "gr045", // El caso Bourne (2002)
  "gr047", // La semilla del diablo (1968)
  "gr049", // Bailando con lobos (1990)
  "gr050", // Espartaco (1960)
  "gr052", // Orgullo y prejuicio (2005)
  "gr053", // Superman (1978)
  "gr054", // Misery (1990)
  "gr059", // My Fair Lady (1964)
  "gr062", // La boda de mi mejor amigo (1997)
  "gr064", // Batman Begins (2005)
  "gr065", // Flashdance (1983)
  "gr069", // Bitelchús (1988)
  "gr070", // Los miserables (2012)
  "gr071", // La gran evasión (1963)
  "gr072", // Mentiroso compulsivo (1997)
  "gr073", // El hundimiento (2004)
  "gr075", // Rebelde sin causa (1955)
  "gr076", // La vida de Pi (2012)
  "gr077", // Platoon (1986)
  "gr078", // Tomates verdes fritos (1991)
  "gr081", // El caballero oscuro: La leyenda renace (2012)
  "gr082", // Doce hombres sin piedad (1957)
  "gr084", // La familia Addams (1991)
  "gr085", // El truco final (El prestigio) (2006)
  "gr088", // Carros de fuego (1981)
  "gr089", // La profecía (1976)
  "gr090", // Star Wars II: El ataque de los clones (2002)
  "gr091", // La tentación vive arriba (1955)
  "gr092", // El guardaespaldas (1992)
  "gr093", // 12 años de esclavitud (2013)
  "gr094", // Los caballeros de la mesa cuadrada y sus locos seguidores (1975)
  "gr097", // Con la muerte en los talones (1959)
  "gr100", // Oficial y caballero (1982)
  "gr102", // Full Monty (1997)
  "gr103", // ¡Olvídate de mí! (2004)
  "gr105", // Atracción fatal (1987)
  "gr107", // El graduado (1967)
  "gr108", // La máscara del Zorro (1998)
  "gr110", // Carrie (1976)
  "gr112", // 50 primeras citas (2004)
  "gr114", // Robin Hood, príncipe de los ladrones (1991)
  "gr116", // Granujas a todo ritmo (1980)
  "gr117", // Destino final (2000)
  "gr118", // El planeta de los simios (1968)
  "gr119", // Mujercitas (2019)
  "gr120", // Jungla de cristal: La venganza (1995)
  "gr123", // Billy Elliot (Quiero bailar) (2000)
  "gr124", // El proyecto de la bruja de Blair (1999)
  "gr125", // El gran Gatsby (2013)
  "gr127", // La teoría del todo (2014)
  "gr128", // El niño con el pijama de rayas (2008)
  "nu002", // El hombre invisible (2020)
  "nu026", // El método Williams (2021)
  "nu027", // Jungle Cruise (2021)
  "nu028", // La casa Gucci (2021)
  "es008", // Abre los ojos (1997)
  "es010", // [REC] (2007)
  "es023", // Tesis (1996)
  "es026", // Airbag (1997)
  "es051", // El otro lado de la cama (2002)
  "es076", // La escopeta nacional (1978)
  "es078", // Fuga de cerebros (2009)
  "es081", // Vente a Alemania, Pepe (1971)
  "es083", // Días de fútbol (2003)
  "es086", // Crimen ferpecto (2004)
  "es089", // El milagro de P. Tinto (1998)
  "es093", // El Bola (2000)
  "es097", // Los bingueros (1979)
  "es112", // Que se mueran los feos (2010)
  "es117", // El bosque animado (1987)
  "es119", // El Lobo (2004)
  "in005", // Cómo entrenar a tu dragón (2010)
  "in007", // La bella durmiente (1959)
  "in008", // Las aventuras de Tadeo Jones (2012)
  "in009", // Ratatouille (2007)
  "in010", // Sonrisas y lágrimas (1965)
  "in011", // Lilo & Stitch (2002)
  "in013", // Hook (El capitán Garfio) (1991)
  "in014", // Zootrópolis (2016)
  "in015", // Babe, el cerdito valiente (1995)
  "in020", // Minions (2015)
  "in027", // Evasión en la granja (2000)
  "in030", // Spirit: El corcel indomable (2002)
  "in031", // 101 dálmatas (1961)
  "in032", // ¡Canta! (2016)
  "in039", // Elf (2003)
  "in040", // Bichos: Una aventura en miniatura (1998)
  "in048", // Los Croods (2013)
  "in051", // La dama y el vagabundo (1955)
  "in053", // Mascotas (2016)
  "in055", // ¡Liberad a Willy! (1993)
  "in056", // Monstruos University (2013)
  "in059", // Happy Feet: Rompiendo el hielo (2006)
  "in064", // Tú a Boston y yo a California (1998)
  "in065", // Alicia en el país de las maravillas (1951)
  "in071", // Big Hero 6 (2014)
  "in072", // Río (2011)
  "in074", // En busca del valle encantado (1988)
  "in077", // La bruja novata (1971)
  "in080", // Bob Esponja: La película (2004)
  "in085", // Polar Express (2004)
  "in086", // Hermano oso (2003)
  "in087", // Red (2022)
  "in089", // Encantada: La historia de Giselle (2007)
  "in091", // Anastasia (1997)
  "in094", // El planeta del tesoro (2002)
  "in097", // Padre no hay más que uno (2019)
  "in099", // El bebé jefazo (2017)
  "in103", // ¡Rompe Ralph! (2012)
  "in108", // Siempre a tu lado, Hachiko (2009)
  "in109", // Bolt (2008)
  "in117", // Flubber y el profesor chiflado (1997)
  "in119", // Los Pitufos (2011)
  "in122", // Las vacaciones de Mr. Bean (2007)
  "in124", // La niñera mágica (2005)
  "im001", // Doctor Strange (2016)
  "im013", // Risky Business (1983)
  "im014", // 10 razones para odiarte (1999)
  "im015", // Historias del Kronen (1995)
  "im017", // Un día de furia (1993)
  "im018"  // Los extraños (2008)
];

// Recomendadas por el videoclub: las imprescindibles de la casa. Llevan la estrella «Recomendada» en su cinta y su
// frase en la ficha («El videoclub recomienda»). No salen mientras se vota (duelos de la Batalla, voto en la sala y
// duelo del día del Reto), para no influir. Pocas: si son muchas, la estrella deja de significar algo.
const RECOMENDADAS = {
  // Clásicos (hasta 1969)
  "ro093": "Amor, guerra y un bar en Marruecos. Tiene más frases míticas que minutos.", // Casablanca (1942)
  "ve082": "Un hombre bueno en su peor noche. La que hay que ver cada Navidad, y cada vez llega más.", // ¡Qué bello es vivir! (1946)
  "ro107": "El musical que te arregla un mal día. Tres minutos de Gene Kelly y estás bailando.", // Cantando bajo la lluvia (1952)
  "gr071": "Un campo de prisioneros, un túnel y Steve McQueen en moto. Casi tres horas que pasan volando.", // La gran evasión (1963)
  // Años 70 y 80
  "az039": "Tres horas que se pasan volando. Hay un antes y un después en el cine de mafiosos.", // El padrino (1972)
  "ro085": "Newman, Redford y una estafa en el Chicago de los años 30. No te fíes de nada ni de nadie.", // El golpe (1973)
  "az006": "Con dos notas de música se te encoge el estómago. La que inventó el taquillazo de verano.", // Tiburón (1975)
  "az034": "Un boxeador al que nadie toma en serio. La escalera, la música y ganas de salir a correr.", // Rocky (1976)
  "am119": "Cinco notas y una montaña que no te sacas de la cabeza. Spielberg mirando al cielo con ilusión.", // Encuentros en la tercera fase (1977)
  "ro017": "Travolta, la pista de baile y los Bee Gees. Mucho más dura de lo que dice su fama.", // Fiebre del sábado noche (1977)
  "az047": "Los Monty Python en su mejor momento. Sales silbando y mirando el lado bueno de la vida.", // La vida de Brian (1979)
  "gr017": "Un chiste cada diez segundos y casi todos funcionan. La comedia más tonta y más lista que hay.", // Aterriza como puedas (1980)
  "az120": "Un hotel vacío, un invierno largo y Jack Nicholson. El miedo que se te queda en los pasillos.", // El resplandor (1980)
  "ro122": "Lluvia, neones y una pregunta que no te quitas de la cabeza. Ciencia ficción con alma.", // Blade Runner (1982)
  "az031": "Una bici, la luna y un amigo de otro planeta. La que nos enseñó a llorar con Spielberg.", // E.T. el extraterrestre (1982)
  "am111": "Al Pacino pasado de vueltas, subiendo desde abajo en Miami. Excesiva de principio a fin, y por eso engancha.", // El precio del poder (Scarface) (1983)
  "gr065": "Soldadora de día, bailarina de noche. Pones la banda sonora y te dan ganas de hacer la audición.", // Flashdance (1983)
  "az005": "Un niño, un libro y un mundo que se desmorona. La fantasía que marcó a toda una generación.", // La historia interminable (1984)
  "es006": "Lo mejor de Delibes y unos actores que no parecen actuar. Te la llevas puesta para días.", // Los santos inocentes (1984)
  "gr002": "Una máquina que no se cansa, no negocia y no para. Poco dinero, mucha idea y un clásico.", // Terminator (1984)
  "gr025": "Cinco chavales castigados un sábado en el instituto. La mejor película de adolescentes de los 80.", // El club de los cinco (1985)
  "az117": "La aventura perfecta para ver en familia: viajes en el tiempo, un DeLorean y una banda sonora que no se olvida.", // Regreso al futuro (1985)
  "am067": "Paul Newman enseñando a jugar al billar a un Tom Cruise muy chulo. Dos estrellas y mucha clase.", // El color del dinero (1986)
  "gr095": "Un monje detective en una abadía donde aparecen muertos. Sean Connery y un misterio medieval.", // El nombre de la rosa (1986)
  "ve015": "Tom Hanks compra una mansión a precio de saldo y se le cae a trozos. Risa de la buena.", // Esta casa es una ruina (1986)
  "ve012": "Espadas, romance y humor en una sola peli. Para ver con tus hijos y disfrutarla tú más.", // La princesa prometida (1987)
  "az085": "Stallone, un camión y campeonatos de pulsos. Los 80 en estado puro, y a mucha honra.", // Yo, el halcón (1987)
  "ro001": "Tom Cruise haciendo malabares con botellas. Un verano de los 80 metido en una película.", // Cocktail (1988)
  "ro018": "Dibujos animados y actores de verdad en una de detectives. Aún cuesta creer cómo la hicieron.", // ¿Quién engañó a Roger Rabbit? (1988)
  "az080": "La que devolvió a Disney a lo grande. Canciones que vas a tararear sin darte cuenta.", // La sirenita (1989)
  // Años 90
  "az044": "Un interrogatorio a través de un cristal que da más miedo que cualquier monstruo.", // El silencio de los corderos (1991)
  "gr092": "Kevin Costner protege a Whitney Houston. La canción te la sabes; la película también merece la pena.", // El guardaespaldas (1992)
  "az114": "Una cárcel, dos amigos y años de paciencia. La que más gente elige como su favorita.", // Cadena perpetua (1994)
  "az009": "La sabana, Hakuna Matata y la mejor banda sonora de Disney. Ponla con los niños y canta tú también.", // El rey león (1994)
  "az018": "Brad Pitt, tres hermanos y los paisajes de Montana. Drama épico de los de ver con manta.", // Leyendas de pasión (1994)
  "ve060": "Un asesino solitario, una niña y una planta. Dura y tierna a la vez, con un villano enorme.", // León: El profesional (1994)
  "ro106": "Póquer, trampas y Mel Gibson con cara de pillo. Un wéstern para pasarlo en grande.", // Maverick (1994)
  "az038": "Diálogos que te sabes de memoria y una historia contada a saltos. Cambió el cine de los 90.", // Pulp Fiction (1994)
  "az019": "Escocia, batallas enormes y un discurso que te pone de pie. Épica de las de antes.", // Braveheart (1995)
  "ve037": "Las Vegas por dentro, cuando mandaba la mafia. De Niro, Pesci y una Sharon Stone enorme.", // Casino (1995)
  "gr120": "Bruce Willis y Samuel L. Jackson resolviendo acertijos por Nueva York a contrarreloj. Pura diversión.", // Jungla de cristal: La venganza (1995)
  "az078": "La primera película hecha entera por ordenador y todavía de las mejores. Para todas las edades.", // Toy Story (1995)
  "az068": "Empieza como una de atracadores y acaba en otro sitio. Tarantino y Rodriguez, sin frenos.", // Abierto hasta el amanecer (1996)
  "az088": "Tom Cruise, un agente deportivo y frases que se quedaron para siempre. ¡Enséñame la pasta!", // Jerry Maguire (1996)
  "es026": "Una despedida de soltero, un anillo perdido y todo se complica. Comedia española sin frenos.", // Airbag (1997)
  "am060": "Travolta y Cage se cambian la cara, literalmente. Una locura de acción que no baja el ritmo.", // Cara a cara (1997)
  "ro074": "Hopkins y Baldwin perdidos en la nieve, con un oso detrás. Supervivencia de la buena.", // El desafío (1997)
  "ro038": "Taxis voladores, una diva azul y Bruce Willis. Ciencia ficción loca y con un color que no se olvida.", // El quinto elemento (1997)
  "az113": "Te hace reír y llorar en la misma escena. Pocas películas lo consiguen.", // La vida es bella (1997)
  "az030": "Tres horas que no se hacen largas. Romance y catástrofe a lo grande, como ya no se hacen.", // Titanic (1997)
  "az012": "Unos perforadores de petróleo al espacio a salvar el mundo. No tiene sentido y da igual: funciona.", // Armageddon (1998)
  "az110": "Un cometa contra la Tierra y gente normal ante el fin del mundo. Más emotiva de lo que esperas.", // Deep Impact (1998)
  "ro070": "Brad Pitt, Anthony Hopkins y un invitado muy especial. Romántica, pausada y elegante.", // ¿Conoces a Joe Black? (1998)
  "am074": "Cuatro amigos, un pacto y una tarta de manzana. La comedia gamberra de toda una generación.", // American Pie (1999)
  "az043": "La primera regla es no hablar de ella. Cuanto menos sepas antes de verla, mejor.", // El club de la lucha (1999)
  "ve068": "Un niño y un robot gigante caído del cielo. Animación de la que te deja un nudo en la garganta.", // El gigante de hierro (1999)
  "az087": "Al Pacino con un equipo en caída libre. Solo el discurso del vestuario ya vale la película.", // Un domingo cualquiera (1999)
  // Del 2000 en adelante
  "ve098": "Una madre sin estudios contra una empresa enorme. Julia Roberts se come la pantalla.", // Erin Brockovich (2000)
  "az036": "Roma, la arena y una venganza a lo grande. Épica para verla sin pestañear.", // Gladiator (2000)
  "az107": "Un pesquero contra la peor tormenta en décadas. Te mareas sin moverte del sofá.", // La tormenta perfecta (2000)
  "gr009": "Empieza el viaje más grande del cine. En cuanto salen de la Comarca, ya no puedes parar.", // El señor de los anillos: La comunidad del anillo (2001)
  "ro103": "Un meteorito, bichos que crecen demasiado rápido y unos científicos desastre. Para reírse sin más.", // Evolution (2001)
  "ro060": "Una casa a oscuras, unos niños que no soportan la luz y un ambiente que no se te va.", // Los otros (2001)
  "am014": "Eminem, un micro y una batalla de gallos en Detroit. No hace falta que te guste el rap.", // 8 millas (2002)
  "ve080": "Un chaval que se hace pasar por piloto, médico y abogado. DiCaprio, Hanks y el juego del gato y el ratón.", // Atrápame si puedes (2002)
  "am080": "El Abismo de Helm y un Gollum que se come cada escena. La trilogía no afloja ni un momento.", // El señor de los anillos: Las dos torres (2002)
  "am075": "Nueva York cuando todo se arreglaba a cuchilladas. Daniel Day-Lewis da miedo de verdad.", // Gangs of New York (2002)
  "az010": "El final de la trilogía, a lo grande: once Óscar y batallas como no se habían visto nunca.", // El señor de los anillos: El retorno del rey (2003)
  "ve103": "Shrek conoce a sus suegros. Más chistes, mejor música y un gato con botas que lo roba todo.", // Shrek 2 (2004)
  "ro032": "Una pareja que rompe y ninguno quiere dejar el piso. Comedia de las que pican.", // Separados (2006)
  "az008": "Will Smith, un perro y Nueva York vacía. La primera media hora no se te olvida.", // Soy leyenda (2007)
  "ve016": "Un padre, un hijo y un mundo que se ha acabado. Dura como pocas, y de las que se quedan contigo.", // La carretera (2009)
  "ro052": "Los diez primeros minutos están entre lo mejor del cine. Lo demás, aventura pura.", // Up (2009)
  "am051": "Un alumno de batería y un profesor que da miedo. Te deja sin aliento como una de acción.", // Whiplash (2014)
  "az057": "La familia más desastrosa, de viaje por carretera. Comedia sin vergüenza para reír a carcajadas.", // Vacaciones (2015)
  "ro043": "Un viaje de 120 años a otro planeta y alguien que se despierta 90 años antes de tiempo.", // Passengers (2016)
  "am062": "Música, colores y una familia que te va a hacer llorar. Para ver con abuelos y nietos.", // Coco (2017)
  "am048": "Una familia rica, un muerto y un detective con acento raro. Un misterio de los de antes, muy divertido." // Puñales por la espalda (2019)
};

// Descubrimientos del videoclub: buenas y poco conocidas, de cualquier colección (las de la colección Descubrimientos, «im»,
// lo son todas sin apuntarlas aquí). Llevan la pegatina «Descubrimiento» en su cinta y una línea en la ficha.
// Como la estrella de recomendada, nunca mientras se vota. Las elige Diego.
const DESCUBRIMIENTOS = [
  "ve076", // El hombre de California (1992)
  "am121", // Eternamente joven (1992)
  "ve101", // Los blancos no la saben meter (1992)
  "am052", // The Game (1997)
  "es089", // El milagro de P. Tinto (1998)
  "am064", // El vuelo del Fénix (2004)
  "ve030", // Amor y otras drogas (2010)
  "ro095", // Enterrado (2010)
  "ve119", // The Fighter (2010)
  "am087", // The Town: Ciudad de ladrones (2010)
  "am029", // Drive (2011)
  "ve052", // El inocente (2011)
  "ve128", // El lado bueno de las cosas (2012)
  "gr013", // Perdida (2014)
  "ve111", // Ballerina (2016)
  "ve061", // Mi amigo el gigante (2016)
  "am044", // Múltiple (2016)
  "ve018", // La suerte de los Logan (2017)
  "gr099", // Un lugar tranquilo (2018)
  "nu021", // Free Guy (2021)
  "nu025", // No mires arriba (2021)
  "in098", // Raya y el último dragón (2021)
  "nu048"  // El menú (2022)
];
