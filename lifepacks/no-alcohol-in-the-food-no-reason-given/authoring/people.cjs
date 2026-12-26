'use strict';
// Everyone who appears in Beatriz's records. All of them are invented.
const { seeded, at } = require('./lib.cjs');

const BEATRIZ_ADDRESS = 'beatriz.carvalho@correio.example';

// key: [person_id, name, email, phone, organisation, what Beatriz wrote on the contact card, how the card is titled]
const table = {
  beatriz: ['person-beatriz-carvalho', 'Beatriz Carvalho', BEATRIZ_ADDRESS, '+351 000 20 100', 'Clínica Fisio Bonfim', '', null],
  // The family. All of them are in the group "Carvalhos".
  graca: ['person-graca-carvalho', 'Graça Carvalho', 'graca.carvalho@correio.example', '+351 000 20 101', '', 'Mãe. Birthday 15 October. Landline is the one she answers.', 'Mãe (Graça Carvalho)'],
  tiago: ['person-tiago-carvalho', 'Tiago Carvalho', 'tiago.carvalho@correio.example', '+351 000 20 102', 'Atelier Douro Norte', 'My brother. Matosinhos. Birthday 12 February.', null],
  lurdes: ['person-lurdes-antunes', 'Lurdes Antunes', 'lurdes.antunes@correio.example', '+351 000 20 103', '', "Tia Lurdes, Mãe's sister. Gaia. Birthday 14 June.", 'Tia Lurdes (Lurdes Antunes)'],
  armando: ['person-armando-antunes', 'Armando Antunes', 'armando.antunes@correio.example', '+351 000 20 104', '', 'Tio Armando.', 'Tio Armando (Armando Antunes)'],
  sofia: ['person-sofia-lopes', 'Sofia Lopes', 'sofia.lopes@correio.example', '+351 000 20 105', '', 'Cousin. Daughter of Tia Lurdes and Tio Armando. Married to Rui.', null],
  rui: ['person-rui-lopes', 'Rui Lopes', 'rui.lopes@correio.example', '+351 000 20 106', '', "Sofia's husband.", null],
  miguel: ['person-miguel-antunes', 'Miguel Antunes', 'miguel.antunes@correio.example', '+351 000 20 107', '', 'Cousin. Braga.', null],
  ines: ['person-ines-rocha', 'Inês Rocha', 'ines.rocha@correio.example', '+351 000 20 108', '', "Miguel's partner. Braga.", null],
  ze: ['person-jose-carvalho', 'José Carvalho', 'jose.carvalho@correio.example', '+351 000 20 109', '', "Tio Zé, Pai's brother. Vila do Conde.", 'Tio Zé (José Carvalho)'],
  amelia: ['person-amelia-carvalho', 'Amélia Carvalho', 'amelia.carvalho@correio.example', '+351 000 20 110', '', 'Tia Amélia.', 'Tia Amélia (Amélia Carvalho)'],
  olinda: ['person-olinda-matos', 'Olinda Matos', 'olinda.matos@correio.example', '+351 000 20 111', '', "Madrinha. Mãe's oldest friend. Foz.", 'Madrinha (Olinda Matos)'],
  // The clinic.
  marta: ['person-marta-queiros', 'Marta Queirós', 'marta.queiros@fisiobonfim.example', '+351 000 20 112', 'Clínica Fisio Bonfim', 'Runs the clinic.', null],
  joao: ['person-joao-seabra', 'João Seabra', 'joao.seabra@fisiobonfim.example', '+351 000 20 113', 'Clínica Fisio Bonfim', 'Physio, the room next to mine. We cover for each other.', null],
  rita: ['person-rita-paiva', 'Rita Paiva', 'recepcao@fisiobonfim.example', '+351 000 20 114', 'Clínica Fisio Bonfim', 'Front desk. Keeps the agenda.', null],
  // Friends and the building.
  catarina: ['person-catarina-mota', 'Catarina Mota', 'catarina.mota@correio.example', '+351 000 20 115', '', 'Since university. Lives in Lisbon now.', null],
  filipa: ['person-filipa-azevedo', 'Filipa Azevedo', 'filipa.azevedo@correio.example', '+351 000 20 116', '', 'Saturday runs.', null],
  alice: ['person-alice-pinho', 'Alice Pinho', 'alice.pinho@correio.example', '+351 000 20 117', '', 'Dona Alice, third floor left. Has my spare key.', 'Dona Alice (Alice Pinho)'],
  paula: ['person-paula-guedes', 'Paula Guedes', 'paula.guedes@correio.example', '+351 000 20 118', '', "Cleans on Thursdays, at Mãe's and here.", null],
  // The restaurant. Reached by email only.
  leonor: ['person-leonor-pimentel', 'Leonor Pimentel', 'eventos@tascadocais.example', '+351 000 20 119', 'Tasca do Cais', 'Runs events at Tasca do Cais. Email is best.', null],
};

const P = Object.fromEntries(Object.entries(table).map(([key, [id, name, email, phone, organization, note, card]]) => [key, { key, id, name, email, phone, organization, note, card: card || name }]));
const people = Object.values(P).map((p) => ({ person_id: p.id, name: p.name }));

// The fourteen people Beatriz has a Messages thread with, and the family group.
// A thread's ID is the start of every message ID in it, so a search for it returns the thread.
const THREADS = ['tiago', 'graca', 'lurdes', 'sofia', 'miguel', 'olinda', 'ze', 'marta', 'joao', 'rita', 'catarina', 'filipa', 'alice', 'paula'];
const convId = (key) => `conv-${P[key].id.replace(/^person-/, '')}`;
const convTitle = (key) => ({ graca: 'Mãe', lurdes: 'Tia Lurdes', ze: 'Tio Zé', olinda: 'Madrinha', alice: 'Dona Alice' }[key] || P[key].name);
const GROUP = { id: 'conv-carvalhos', title: 'Carvalhos', members: ['beatriz', 'graca', 'tiago', 'lurdes', 'armando', 'sofia', 'rui', 'miguel', 'ines', 'ze', 'amelia', 'olinda'] };

// Contacts: one card per person above, and a few cards with no person behind them.
const CARD_DATE = at('2025-01-02', '21:10');
const LATER_CARDS = { leonor: at('2026-09-03', '18:40'), paula: at('2025-03-06', '19:05') };
const contacts = [
  ...Object.values(P).filter((p) => p.key !== 'beatriz').map((p) => ({
    id: `contact-${p.id.replace(/^person-/, '')}`, account_id: 'contacts-beatriz', ...seeded(LATER_CARDS[p.key] || CARD_DATE),
    display_name: p.card, person_id: p.id, emails: [p.email], phones: [p.phone],
    organization: p.organization, groups: GROUP.members.includes(p.key) ? ['Family'] : [], notes: p.note, archived: false,
  })),
  ...[
    ['contact-clinica-dentaria-marques', 'Clínica Dentária Marquês', 'marcacoes@dentariamarques.example', '+351 000 20 201', 'Dentist. Dr Vasco.'],
    ['contact-cabeleireiro-lena', 'Lena (hairdresser)', 'lena@salaolena.example', '+351 000 20 202', 'Saturdays fill up; book Monday evenings.'],
    ['contact-condominio-heroismo', 'Condomínio Rua do Heroísmo 214', 'administracao@condominio-heroismo.example', '+351 000 20 203', 'Building administration. Minutes and notices come by email.'],
    ['contact-estudio-corpo-linha', 'Estúdio Corpo & Linha', 'ola@corpoelinha.example', '+351 000 20 204', 'Pilates, Wednesdays 19:00. Teresa teaches.'],
    ['contact-oficina-campanha', 'Oficina Campanhã', 'oficina@oficinacampanha.example', '+351 000 20 205', 'Car service and inspection.'],
    ['contact-farmacia-bonfim', 'Farmácia do Bonfim', 'geral@farmaciabonfim.example', '+351 000 20 206', "Mãe's prescriptions are kept on file here."],
    ['contact-livraria-poveira', 'Livraria Poveira', 'encomendas@livrariapoveira.example', '+351 000 20 207', 'Orders books in. Ask for Sr. Abel.'],
    ['contact-formacao-movimento', 'Formação em Movimento', 'cursos@formacaoemmovimento.example', '+351 000 20 208', 'Weekend courses for physios.'],
  ].map(([id, display_name, email, phone, notes]) => ({
    id, account_id: 'contacts-beatriz', ...seeded(CARD_DATE), display_name, person_id: null, emails: [email], phones: [phone],
    organization: '', groups: [], notes, archived: false,
  })),
];

module.exports = { P, people, contacts, THREADS, GROUP, convId, convTitle, BEATRIZ_ADDRESS };
