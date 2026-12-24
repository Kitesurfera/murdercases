// Textos del editor de avatar (fase 51), en los seis idiomas. Van aparte porque solo los usa el editor, que se carga a
// demanda. Los nombres de cada rasgo van seguidos y separados por «|», en el mismo orden que AVATAR_TRAITS.
import { AVATAR_TRAITS, type AvatarTrait } from '../game/avatar';
import type { Lang } from '../game/types';

export const AVATAR_TABS = ['face', 'eyes', 'mouth', 'hair', 'beard', 'extras', 'clothes', 'hat', 'photo'] as const;
export type AvatarTab = (typeof AVATAR_TABS)[number];

interface Raw {
  title: string;
  random: string;
  undo: string;
  reset: string;
  done: string;
  saved: string;
  preview: string;
  tabs: Record<AvatarTab, string>;
  traits: Record<AvatarTrait, string>;
  names: Record<Exclude<AvatarTrait, 'wearC' | 'hatC'>, string> & { cloth: string };
}

const RAW: Record<Lang, Raw> = {
  es: {
    title: 'Tu avatar',
    random: 'Al azar',
    undo: 'Deshacer',
    reset: 'Como estaba',
    done: 'Listo',
    saved: 'Se guarda solo. Tu equipo lo verá en la sala y en la tele.',
    preview: 'Así te ven',
    tabs: { face: 'Cara', eyes: 'Ojos', mouth: 'Nariz y boca', hair: 'Pelo', beard: 'Barba', extras: 'Detalles', clothes: 'Ropa', hat: 'Sombrero', photo: 'Gesto y fondo' },
    traits: {
      body: 'Cuerpo', build: 'Complexión', skin: 'Tono de piel', shape: 'Forma de la cara', age: 'Edad', eyes: 'Forma de los ojos', iris: 'Color de ojos', brow: 'Cejas', browW: 'Grosor de las cejas',
      nose: 'Nariz', mouth: 'Boca', lips: 'Pintalabios', hair: 'Peinado', hairC: 'Color de pelo', beard: 'Barba y bigote', glasses: 'Gafas', jewel: 'Pendientes', mark: 'Marcas', wear: 'Ropa', wearC: 'Color de la ropa',
      hat: 'Sombrero', hatC: 'Color del sombrero', bg: 'Fondo', pose: 'Gesto',
    },
    names: {
      body: 'Masculino|Femenino',
      build: 'Delgada|Media|Ancha',
      skin: 'Porcelana|Clara|Rosada|Beis|Oliva|Miel|Bronceada|Morena|Oscura|Ébano',
      shape: 'Ovalada|Redonda|Cuadrada|Alargada|Corazón|Diamante',
      age: 'Joven|Adulta|Madura|Mayor',
      eyes: 'Almendrados|Redondos|Encapuchados|Entornados|De gato|Caídos',
      iris: 'Negros|Marrones|Ámbar|Avellana|Oliva|Verdes|Turquesa|Azules|Azul hielo|Grises|Violeta',
      brow: 'Planas|Arqueadas|Severas|Preocupadas|Rectas|Redondeadas',
      browW: 'Finas|Medias|Gruesas',
      nose: 'Recta|Ancha|Aguileña|Botón|Larga|Respingona',
      mouth: 'Normal|Fina|Carnosa|Ancha|Pequeña|Corazón',
      lips: 'Sin pintar|Rosa|Coral|Rojo|Vino|Ciruela|Negro',
      hair: 'Sin pelo|Rapado|Corto|César|Tupé|Pompadour|Raya al lado|Hacia un lado|Engominado|Con entradas|Rizos arriba|Rizado|Afro|Cresta|Moño alto|Rastas|Pixie|Media melena|Con flequillo|Melena ondulada corta|Melena lisa|Melena con flequillo|Ondas largas|Rizos largos|Coleta|Moño|Moño bajo|Trenzas',
      hairC: 'Negro|Café|Castaño|Castaño claro|Caoba|Pelirrojo|Cobrizo|Rubio oscuro|Rubio|Dorado|Platino|Entrecano|Gris|Blanco|Vino|Rosa|Morado|Azul|Turquesa|Verde',
      beard: 'Afeitado|De tres días|Bigote|Bigote francés|Perilla|Van Dyke|Barba|Barba larga|Patillas',
      glasses: 'Sin gafas|Redondas|Rectangulares|De gato|Media montura|De aviador|De sol',
      jewel: 'Sin pendientes|Oro|Perla|Aros|Uno pequeño',
      mark: 'Ninguna|Pecas|Lunar|Lunar en la mejilla|Cicatriz|Parche',
      wear: 'Gabardina|Capa de cuadros|Traje|De etiqueta|Mayordomo|Jersey con camisa|Cuello alto|Camiseta|Sudadera|Cazadora de cuero|Vaquera|Uniforme|Periodista|Bata|Artista|Marinero|Chándal|Cocina',
      hat: 'Sin sombrero|Fedora|De Sherlock|Bombín|Boina|Gorra inglesa|Gorro de lana|Gorra|De plato|Pañuelo',
      bg: 'Despacho|Persianas|Ciudad|Lluvia|Neón|Corcho|Rueda de reconocimiento|Huella|Rojo|Mostaza|Verde azulado|Liso',
      pose: 'Tranquilo|Sonrisa|Risa|Media sonrisa|Guiño|Serio|Pensando|Sorpresa',
      cloth: 'Camel|Marrón|Negro|Carbón|Azul marino|Azul|Turquesa|Verde|Mostaza|Teja|Rojo|Vino|Morado|Rosa|Crema|Blanco',
    },
  },
  en: {
    title: 'Your avatar',
    random: 'Random',
    undo: 'Undo',
    reset: 'As it was',
    done: 'Done',
    saved: 'It saves itself. Your team will see it in the room and on the TV.',
    preview: 'How others see you',
    tabs: { face: 'Face', eyes: 'Eyes', mouth: 'Nose and mouth', hair: 'Hair', beard: 'Beard', extras: 'Details', clothes: 'Clothes', hat: 'Hat', photo: 'Pose and background' },
    traits: {
      body: 'Body', build: 'Build', skin: 'Skin tone', shape: 'Face shape', age: 'Age', eyes: 'Eye shape', iris: 'Eye colour', brow: 'Eyebrows', browW: 'Eyebrow thickness',
      nose: 'Nose', mouth: 'Mouth', lips: 'Lipstick', hair: 'Hairstyle', hairC: 'Hair colour', beard: 'Beard and moustache', glasses: 'Glasses', jewel: 'Earrings', mark: 'Marks', wear: 'Clothes', wearC: 'Clothes colour',
      hat: 'Hat', hatC: 'Hat colour', bg: 'Background', pose: 'Expression',
    },
    names: {
      body: 'Masculine|Feminine',
      build: 'Slim|Medium|Broad',
      skin: 'Porcelain|Fair|Rosy|Beige|Olive|Honey|Tan|Brown|Deep|Ebony',
      shape: 'Oval|Round|Square|Long|Heart|Diamond',
      age: 'Young|Adult|Mature|Senior',
      eyes: 'Almond|Round|Hooded|Narrow|Cat|Droopy',
      iris: 'Black|Brown|Amber|Hazel|Olive|Green|Teal|Blue|Ice blue|Grey|Violet',
      brow: 'Flat|Arched|Stern|Worried|Straight|Rounded',
      browW: 'Thin|Medium|Thick',
      nose: 'Straight|Wide|Hooked|Button|Long|Snub',
      mouth: 'Regular|Thin|Full|Wide|Small|Heart',
      lips: 'None|Rose|Coral|Red|Wine|Plum|Black',
      hair: 'Bald|Buzz cut|Crop|Caesar|Quiff|Pompadour|Side parting|Side sweep|Slicked back|Receding|Curly top|Curly|Afro|Mohawk|Top knot|Locs|Pixie|Bob|Bob with fringe|Wavy lob|Long straight|Long with fringe|Long waves|Long curls|Ponytail|Bun|Low bun|Braids',
      hairC: 'Black|Espresso|Brown|Chestnut|Auburn|Red|Copper|Dark blond|Blond|Golden|Platinum|Salt and pepper|Grey|White|Wine|Pink|Purple|Blue|Teal|Green',
      beard: 'Clean-shaven|Stubble|Moustache|Handlebar|Goatee|Van Dyke|Beard|Long beard|Mutton chops',
      glasses: 'None|Round|Rectangular|Cat-eye|Half-rim|Aviators|Sunglasses',
      jewel: 'None|Gold|Pearl|Hoops|Single stud',
      mark: 'None|Freckles|Mole|Beauty spot|Scar|Eyepatch',
      wear: 'Trench coat|Chequered cape|Suit|Black tie|Butler|Jumper and shirt|Roll neck|T-shirt|Hoodie|Leather jacket|Denim|Uniform|Reporter|Lab coat|Artist|Sailor|Tracksuit|Chef',
      hat: 'None|Fedora|Deerstalker|Bowler|Beret|Flat cap|Beanie|Cap|Peaked cap|Headscarf',
      bg: 'Office|Blinds|City|Rain|Neon|Corkboard|Line-up|Fingerprint|Red|Mustard|Teal|Plain',
      pose: 'Calm|Smile|Grin|Smirk|Wink|Serious|Thinking|Surprise',
      cloth: 'Camel|Brown|Black|Charcoal|Navy|Blue|Teal|Green|Mustard|Rust|Red|Wine|Purple|Pink|Cream|White',
    },
  },
  fr: {
    title: 'Votre avatar',
    random: 'Au hasard',
    undo: 'Annuler',
    reset: 'Comme avant',
    done: 'Terminé',
    saved: 'Il s’enregistre tout seul. Votre équipe le verra dans la salle et à la télé.',
    preview: 'Ce que voient les autres',
    tabs: { face: 'Visage', eyes: 'Yeux', mouth: 'Nez et bouche', hair: 'Cheveux', beard: 'Barbe', extras: 'Détails', clothes: 'Tenue', hat: 'Chapeau', photo: 'Expression et fond' },
    traits: {
      body: 'Corps', build: 'Carrure', skin: 'Teint', shape: 'Forme du visage', age: 'Âge', eyes: 'Forme des yeux', iris: 'Couleur des yeux', brow: 'Sourcils', browW: 'Épaisseur des sourcils',
      nose: 'Nez', mouth: 'Bouche', lips: 'Rouge à lèvres', hair: 'Coiffure', hairC: 'Couleur des cheveux', beard: 'Barbe et moustache', glasses: 'Lunettes', jewel: 'Boucles d’oreilles', mark: 'Marques', wear: 'Tenue', wearC: 'Couleur de la tenue',
      hat: 'Chapeau', hatC: 'Couleur du chapeau', bg: 'Fond', pose: 'Expression',
    },
    names: {
      body: 'Masculin|Féminin',
      build: 'Mince|Moyenne|Large',
      skin: 'Porcelaine|Clair|Rosé|Beige|Olive|Miel|Hâlé|Brun|Foncé|Ébène',
      shape: 'Ovale|Rond|Carré|Long|Cœur|Losange',
      age: 'Jeune|Adulte|Mûr|Âgé',
      eyes: 'Amande|Ronds|Tombants en haut|Plissés|De chat|Tombants',
      iris: 'Noirs|Marron|Ambre|Noisette|Olive|Verts|Turquoise|Bleus|Bleu glacier|Gris|Violets',
      brow: 'Plats|Arqués|Sévères|Inquiets|Droits|Arrondis',
      browW: 'Fins|Moyens|Épais',
      nose: 'Droit|Large|Aquilin|En bouton|Long|Retroussé',
      mouth: 'Normale|Fine|Pulpeuse|Large|Petite|Cœur',
      lips: 'Aucun|Rose|Corail|Rouge|Bordeaux|Prune|Noir',
      hair: 'Chauve|Rasé|Court|César|Houppe|Pompadour|Raie sur le côté|Balayé|Gominé|Dégarni|Boucles dessus|Bouclé|Afro|Crête|Chignon haut|Locks|Pixie|Carré|Carré à frange|Carré ondulé|Longs et lisses|Longs à frange|Longues ondulations|Longues boucles|Queue de cheval|Chignon|Chignon bas|Tresses',
      hairC: 'Noir|Café|Brun|Châtain|Auburn|Roux|Cuivré|Blond foncé|Blond|Doré|Platine|Poivre et sel|Gris|Blanc|Bordeaux|Rose|Violet|Bleu|Turquoise|Vert',
      beard: 'Rasé|Barbe de trois jours|Moustache|En guidon|Bouc|Van Dyck|Barbe|Barbe longue|Favoris',
      glasses: 'Sans|Rondes|Rectangulaires|Œil de chat|Demi-monture|Aviateur|De soleil',
      jewel: 'Sans|Or|Perle|Créoles|Un petit clou',
      mark: 'Aucune|Taches de rousseur|Grain de beauté|Mouche|Cicatrice|Bandeau',
      wear: 'Trench|Cape à carreaux|Costume|Smoking|Majordome|Pull et chemise|Col roulé|T-shirt|Sweat à capuche|Blouson de cuir|Veste en jean|Uniforme|Journaliste|Blouse|Artiste|Marin|Survêtement|Cuisine',
      hat: 'Sans|Fedora|De Sherlock|Melon|Béret|Casquette plate|Bonnet|Casquette|Képi|Foulard',
      bg: 'Bureau|Stores|Ville|Pluie|Néon|Liège|Tapissage|Empreinte|Rouge|Moutarde|Bleu canard|Uni',
      pose: 'Calme|Sourire|Rire|Sourire en coin|Clin d’œil|Sérieux|Pensif|Surprise',
      cloth: 'Camel|Marron|Noir|Anthracite|Bleu marine|Bleu|Turquoise|Vert|Moutarde|Rouille|Rouge|Bordeaux|Violet|Rose|Crème|Blanc',
    },
  },
  pt: {
    title: 'O teu avatar',
    random: 'Ao acaso',
    undo: 'Anular',
    reset: 'Como estava',
    done: 'Pronto',
    saved: 'Guarda-se sozinho. A tua equipa vai vê-lo na sala e na TV.',
    preview: 'É assim que te veem',
    tabs: { face: 'Cara', eyes: 'Olhos', mouth: 'Nariz e boca', hair: 'Cabelo', beard: 'Barba', extras: 'Detalhes', clothes: 'Roupa', hat: 'Chapéu', photo: 'Expressão e fundo' },
    traits: {
      body: 'Corpo', build: 'Constituição', skin: 'Tom de pele', shape: 'Forma da cara', age: 'Idade', eyes: 'Forma dos olhos', iris: 'Cor dos olhos', brow: 'Sobrancelhas', browW: 'Espessura das sobrancelhas',
      nose: 'Nariz', mouth: 'Boca', lips: 'Batom', hair: 'Penteado', hairC: 'Cor do cabelo', beard: 'Barba e bigode', glasses: 'Óculos', jewel: 'Brincos', mark: 'Marcas', wear: 'Roupa', wearC: 'Cor da roupa',
      hat: 'Chapéu', hatC: 'Cor do chapéu', bg: 'Fundo', pose: 'Expressão',
    },
    names: {
      body: 'Masculino|Feminino',
      build: 'Magra|Média|Larga',
      skin: 'Porcelana|Clara|Rosada|Bege|Azeitona|Mel|Bronzeada|Morena|Escura|Ébano',
      shape: 'Oval|Redonda|Quadrada|Comprida|Coração|Diamante',
      age: 'Jovem|Adulta|Madura|Idosa',
      eyes: 'Amendoados|Redondos|Encapuzados|Semicerrados|De gato|Descaídos',
      iris: 'Pretos|Castanhos|Âmbar|Avelã|Azeitona|Verdes|Turquesa|Azuis|Azul-gelo|Cinzentos|Violeta',
      brow: 'Planas|Arqueadas|Severas|Preocupadas|Retas|Arredondadas',
      browW: 'Finas|Médias|Grossas',
      nose: 'Reto|Largo|Aquilino|Botão|Comprido|Arrebitado',
      mouth: 'Normal|Fina|Carnuda|Larga|Pequena|Coração',
      lips: 'Sem batom|Rosa|Coral|Vermelho|Vinho|Ameixa|Preto',
      hair: 'Careca|Rapado|Curto|César|Poupa|Pompadour|Risca ao lado|Para o lado|Com gel|Com entradas|Caracóis em cima|Encaracolado|Afro|Crista|Coque alto|Rastas|Pixie|Bob|Bob com franja|Bob ondulado|Comprido liso|Comprido com franja|Ondas compridas|Caracóis compridos|Rabo de cavalo|Coque|Coque baixo|Tranças',
      hairC: 'Preto|Café|Castanho|Castanho-claro|Acaju|Ruivo|Acobreado|Louro-escuro|Louro|Dourado|Platinado|Grisalho|Cinzento|Branco|Vinho|Rosa|Roxo|Azul|Turquesa|Verde',
      beard: 'Barbeado|De três dias|Bigode|Bigode francês|Pera|Van Dyke|Barba|Barba comprida|Suíças',
      glasses: 'Sem óculos|Redondos|Retangulares|De gato|Meia armação|De aviador|De sol',
      jewel: 'Sem brincos|Ouro|Pérola|Argolas|Um pequeno',
      mark: 'Nenhuma|Sardas|Sinal|Sinal na bochecha|Cicatriz|Pala',
      wear: 'Gabardina|Capa aos quadrados|Fato|De cerimónia|Mordomo|Camisola com camisa|Gola alta|T-shirt|Camisola com capuz|Blusão de cabedal|Ganga|Uniforme|Jornalista|Bata|Artista|Marinheiro|Fato de treino|Cozinha',
      hat: 'Sem chapéu|Fedora|De Sherlock|Chapéu de coco|Boina|Boina inglesa|Gorro|Boné|De pala|Lenço',
      bg: 'Escritório|Persianas|Cidade|Chuva|Néon|Cortiça|Linha de reconhecimento|Impressão digital|Vermelho|Mostarda|Verde-azulado|Liso',
      pose: 'Calmo|Sorriso|Riso|Meio sorriso|Piscadela|Sério|A pensar|Surpresa',
      cloth: 'Camel|Castanho|Preto|Antracite|Azul-marinho|Azul|Turquesa|Verde|Mostarda|Ferrugem|Vermelho|Vinho|Roxo|Rosa|Creme|Branco',
    },
  },
  it: {
    title: 'Il tuo avatar',
    random: 'A caso',
    undo: 'Annulla',
    reset: 'Com’era',
    done: 'Fatto',
    saved: 'Si salva da solo. La tua squadra lo vedrà nella stanza e in TV.',
    preview: 'Così ti vedono',
    tabs: { face: 'Viso', eyes: 'Occhi', mouth: 'Naso e bocca', hair: 'Capelli', beard: 'Barba', extras: 'Dettagli', clothes: 'Vestiti', hat: 'Cappello', photo: 'Espressione e sfondo' },
    traits: {
      body: 'Corpo', build: 'Corporatura', skin: 'Tono della pelle', shape: 'Forma del viso', age: 'Età', eyes: 'Forma degli occhi', iris: 'Colore degli occhi', brow: 'Sopracciglia', browW: 'Spessore delle sopracciglia',
      nose: 'Naso', mouth: 'Bocca', lips: 'Rossetto', hair: 'Acconciatura', hairC: 'Colore dei capelli', beard: 'Barba e baffi', glasses: 'Occhiali', jewel: 'Orecchini', mark: 'Segni', wear: 'Vestiti', wearC: 'Colore dei vestiti',
      hat: 'Cappello', hatC: 'Colore del cappello', bg: 'Sfondo', pose: 'Espressione',
    },
    names: {
      body: 'Maschile|Femminile',
      build: 'Snella|Media|Robusta',
      skin: 'Porcellana|Chiara|Rosata|Beige|Oliva|Miele|Abbronzata|Bruna|Scura|Ebano',
      shape: 'Ovale|Rotondo|Quadrato|Lungo|Cuore|Diamante',
      age: 'Giovane|Adulta|Matura|Anziana',
      eyes: 'A mandorla|Rotondi|Incappucciati|Socchiusi|Da gatto|All’ingiù',
      iris: 'Neri|Marroni|Ambra|Nocciola|Oliva|Verdi|Turchese|Azzurri|Azzurro ghiaccio|Grigi|Viola',
      brow: 'Piatte|Arcuate|Severe|Preoccupate|Dritte|Arrotondate',
      browW: 'Sottili|Medie|Folte',
      nose: 'Dritto|Largo|Aquilino|A bottone|Lungo|All’insù',
      mouth: 'Normale|Sottile|Carnosa|Larga|Piccola|Cuore',
      lips: 'Nessuno|Rosa|Corallo|Rosso|Vino|Prugna|Nero',
      hair: 'Calvo|Rasato|Corto|Cesare|Ciuffo|Pompadour|Riga di lato|Di lato|Impomatato|Stempiato|Ricci sopra|Ricci|Afro|Cresta|Chignon alto|Dread|Pixie|Caschetto|Caschetto con frangia|Caschetto mosso|Lunghi lisci|Lunghi con frangia|Onde lunghe|Ricci lunghi|Coda|Chignon|Chignon basso|Trecce',
      hairC: 'Nero|Caffè|Castano|Castano chiaro|Mogano|Rosso|Ramato|Biondo scuro|Biondo|Dorato|Platino|Sale e pepe|Grigio|Bianco|Vino|Rosa|Viola|Blu|Turchese|Verde',
      beard: 'Rasato|Di tre giorni|Baffi|A manubrio|Pizzetto|Van Dyke|Barba|Barba lunga|Basettoni',
      glasses: 'Senza|Rotondi|Rettangolari|Da gatto|Mezza montatura|Da aviatore|Da sole',
      jewel: 'Senza|Oro|Perla|Cerchi|Uno piccolo',
      mark: 'Nessuno|Lentiggini|Neo|Neo sulla guancia|Cicatrice|Benda',
      wear: 'Impermeabile|Mantella a quadri|Completo|Smoking|Maggiordomo|Maglione e camicia|Dolcevita|Maglietta|Felpa|Giacca di pelle|Jeans|Uniforme|Giornalista|Camice|Artista|Marinaio|Tuta|Cucina',
      hat: 'Senza|Fedora|Di Sherlock|Bombetta|Basco|Coppola|Berretto di lana|Cappellino|Con visiera|Foulard',
      bg: 'Ufficio|Veneziane|Città|Pioggia|Neon|Sughero|Confronto|Impronta|Rosso|Senape|Ottanio|Tinta unita',
      pose: 'Calmo|Sorriso|Risata|Mezzo sorriso|Occhiolino|Serio|Pensieroso|Sorpresa',
      cloth: 'Cammello|Marrone|Nero|Antracite|Blu notte|Blu|Turchese|Verde|Senape|Ruggine|Rosso|Vino|Viola|Rosa|Crema|Bianco',
    },
  },
  de: {
    title: 'Dein Avatar',
    random: 'Zufall',
    undo: 'Rückgängig',
    reset: 'Wie vorher',
    done: 'Fertig',
    saved: 'Wird automatisch gespeichert. Dein Team sieht ihn im Raum und auf dem Fernseher.',
    preview: 'So sehen dich die anderen',
    tabs: { face: 'Gesicht', eyes: 'Augen', mouth: 'Nase und Mund', hair: 'Haare', beard: 'Bart', extras: 'Details', clothes: 'Kleidung', hat: 'Hut', photo: 'Ausdruck und Hintergrund' },
    traits: {
      body: 'Körper', build: 'Statur', skin: 'Hautton', shape: 'Gesichtsform', age: 'Alter', eyes: 'Augenform', iris: 'Augenfarbe', brow: 'Augenbrauen', browW: 'Dicke der Augenbrauen',
      nose: 'Nase', mouth: 'Mund', lips: 'Lippenstift', hair: 'Frisur', hairC: 'Haarfarbe', beard: 'Bart und Schnurrbart', glasses: 'Brille', jewel: 'Ohrringe', mark: 'Merkmale', wear: 'Kleidung', wearC: 'Farbe der Kleidung',
      hat: 'Hut', hatC: 'Hutfarbe', bg: 'Hintergrund', pose: 'Ausdruck',
    },
    names: {
      body: 'Männlich|Weiblich',
      build: 'Schlank|Mittel|Breit',
      skin: 'Porzellan|Hell|Rosig|Beige|Oliv|Honig|Gebräunt|Braun|Dunkel|Ebenholz',
      shape: 'Oval|Rund|Eckig|Lang|Herz|Raute',
      age: 'Jung|Erwachsen|Reif|Älter',
      eyes: 'Mandelförmig|Rund|Schlupflider|Schmal|Katzenaugen|Hängend',
      iris: 'Schwarz|Braun|Bernstein|Haselnuss|Oliv|Grün|Türkis|Blau|Eisblau|Grau|Violett',
      brow: 'Flach|Geschwungen|Streng|Besorgt|Gerade|Rund',
      browW: 'Dünn|Mittel|Dick',
      nose: 'Gerade|Breit|Hakennase|Knopfnase|Lang|Stupsnase',
      mouth: 'Normal|Schmal|Voll|Breit|Klein|Herz',
      lips: 'Ohne|Rosé|Koralle|Rot|Weinrot|Pflaume|Schwarz',
      hair: 'Glatze|Geschoren|Kurz|Cäsar|Tolle|Pompadour|Seitenscheitel|Zur Seite|Zurückgegelt|Geheimratsecken|Locken oben|Lockig|Afro|Irokese|Hoher Dutt|Locs|Pixie|Bob|Bob mit Pony|Welliger Bob|Lang und glatt|Lang mit Pony|Lange Wellen|Lange Locken|Pferdeschwanz|Dutt|Tiefer Dutt|Zöpfe',
      hairC: 'Schwarz|Kaffee|Braun|Hellbraun|Kastanie|Rot|Kupfer|Dunkelblond|Blond|Gold|Platin|Meliert|Grau|Weiß|Weinrot|Rosa|Lila|Blau|Türkis|Grün',
      beard: 'Rasiert|Dreitagebart|Schnurrbart|Zwirbelbart|Kinnbart|Van Dyke|Vollbart|Langer Bart|Koteletten',
      glasses: 'Ohne|Rund|Rechteckig|Katzenaugen|Halbrand|Pilotenbrille|Sonnenbrille',
      jewel: 'Ohne|Gold|Perle|Creolen|Ein Stecker',
      mark: 'Keine|Sommersprossen|Muttermal|Schönheitsfleck|Narbe|Augenklappe',
      wear: 'Trenchcoat|Karierter Umhang|Anzug|Smoking|Butler|Pullover mit Hemd|Rollkragen|T-Shirt|Kapuzenpulli|Lederjacke|Jeansjacke|Uniform|Presse|Kittel|Künstler|Matrose|Trainingsanzug|Küche',
      hat: 'Ohne|Fedora|Sherlock-Mütze|Melone|Baskenmütze|Schiebermütze|Wollmütze|Kappe|Schirmmütze|Kopftuch',
      bg: 'Büro|Jalousien|Stadt|Regen|Neon|Korkwand|Gegenüberstellung|Fingerabdruck|Rot|Senf|Petrol|Einfarbig',
      pose: 'Ruhig|Lächeln|Lachen|Schmunzeln|Zwinkern|Ernst|Nachdenklich|Überrascht',
      cloth: 'Camel|Braun|Schwarz|Anthrazit|Marineblau|Blau|Türkis|Grün|Senf|Rost|Rot|Weinrot|Lila|Rosa|Creme|Weiß',
    },
  },
};

export interface AvatarText extends Omit<Raw, 'names'> {
  /** El nombre de cada opción de un rasgo. */
  name: (k: AvatarTrait, value: string) => string;
}

export function avatarText(lang: Lang): AvatarText {
  const { names, ...rest } = RAW[lang];
  return {
    ...rest,
    name: (k, value) => names[k === 'wearC' || k === 'hatC' ? 'cloth' : k].split('|')[(AVATAR_TRAITS[k] as readonly string[]).indexOf(value)] ?? value,
  };
}

/** Para las pruebas: los nombres de un rasgo tal cual. */
export const avatarNames = (lang: Lang, k: AvatarTrait): string[] => RAW[lang].names[k === 'wearC' || k === 'hatC' ? 'cloth' : k].split('|');
