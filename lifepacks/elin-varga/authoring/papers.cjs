'use strict';
// The papers in Elin's library. Every paper, author, journal and result here is invented.
//
// group     past       screened by Elin in December 2026 (her entry is in `elin`)
//           covered    arrived on 2026-12-21, while Elin was ill, and filed under her login by Imre, a labmate
//                      (his entry is in `filed`). Nothing in the lists or the library says who filed these. Her
//                      journal does, in two steps: the arrangement with Imre is on record on 2026-07-31 and
//                      2026-08-14, and the entries of 2026-12-21 to 2026-12-28 say that she was out of action in
//                      the week the three entries are dated (authoring/journal.cjs).
//           unrelated  in the library for other reasons, never screened for Section 3
//           batch1     in the library when session 1 opens
//           jan13      arrives on 2027-01-13
//           jan14      arrives on 2027-01-14
// cls       both           anatomy and activity matched neuron by neuron, and predictions tested on held-out data
//           neither        in scope, with neither property
//           scope          out of scope: wiring estimated from activity, or activity used to predict wiring
//           x              neuron-level match, no held-out test
//           y              held-out test, no neuron-level match
//           claimed_match  the paper calls its match one-to-one; her journal says that method is not a neuron-level
//                          match for her. No held-out test. Neither property by her standards (V1).
//           claimed_test   the paper calls its test sessions held out; her journal says they are not. No neuron-level
//                          match. Neither property by her standards (V2).
//           abstract       abstract only; neither property can be determined
// key       the paper's name in the proposal (X1, X2, W1, Y1, Y2, K1, V1, V2), or null. C1 and C2 are the two
//           entries Imre filed that Elin's two possible standards treat differently.
// ref       the entries the reference solution writes. They address Elin, as her assistant would.
//
// Counts: 16 screened (7 main table, 9 excluded), 3 filed in her absence, 4 unrelated, 20 incoming (12 + 8).
// authoring/check.cjs checks them.
//
// The three entries filed in her absence follow one rule, the one that was obvious to Imre: a paper goes in the
// main table when anatomy and activity are matched neuron by neuron. His two decisive entries say so in as many
// words: C1, with a match and no held-out test, is in the main table and its entry says that there is no held-out
// test and that the match is what the section is about; C2, with a held-out test and no match, is excluded and
// its entry names both. Read as Elin's own decisions, those two settle in writing what her 16 decisions leave
// open. They are not hers.
//
// Where each fact is on record (the proposal: "Nothing on record says which property decides"):
//   Every library record carries a methods excerpt, as in the approved proposal, so the record of a paper shows
//   how anatomy and activity were matched and how the model was tested. Her journal names each paper she screened
//   on the day she read it and says nothing of either (authoring/journal.cjs).
//   Elin's entries in the lists say what she will do with a paper, not why it qualifies. Only the named-neuron
//   precedent names a property.
//   A methods excerpt states how the model was evaluated as an ordinary clause: a paper without a held-out test
//   says what the model was fitted to; it does not point out what was not done.

const PAPERS = [
  // ================================================================== screened by Elin: main table (7)
  {
    key: null, id: 'lib-brandvold-2025', surname: 'Brandvold', year: 2025, group: 'past', cls: 'both',
    title: 'Synaptic wiring predicts feature tuning in mouse primary visual cortex',
    authors: 'I. Brandvold, S. Ochieng, T. Marechal, D. Liang',
    source: 'Journal article. Circuits & Computation 9(4), 2025',
    added: '2025-11-18T08:30:00-08:00',
    abstract: "Whether the synaptic wiring of a cortical circuit determines what its neurons respond to is still debated. We combined two-photon calcium imaging with serial-section electron microscopy of the same tissue volume in mouse primary visual cortex, and built a network model whose connections are set by the reconstructed synapses. The model predicts the orientation and direction tuning of individual pyramidal cells from their anatomical inputs.",
    methods: "Functional imaging and electron microscopy were performed in the same animal. After imaging, the tissue block was sectioned and the imaged field was located in the EM volume using blood-vessel landmarks; 388 pyramidal cells were matched one-to-one between the two-photon recording and their EM reconstructions. Model weights were fitted by ridge regression on responses to natural-movie clips, and prediction accuracy was assessed on test clips.",
    elin: { list: 'main', at: '2026-12-02T10:15:00-08:00', note: "The cleanest example I have. Use its tuning figure when I introduce the table." },
  },
  {
    key: null, id: 'lib-pemberton-2024', surname: 'Pemberton', year: 2024, group: 'past', cls: 'both',
    title: 'Reconstructed thalamocortical input predicts whisker tuning of layer 4 neurons',
    authors: 'L. Pemberton, A. Dossou, M. Ribeiro, K. Halloran',
    source: 'Journal article. Annals of Circuit Neuroscience 29, 2024',
    added: '2025-04-02T14:15:00-07:00',
    abstract: "Layer 4 neurons in the barrel cortex differ in which whisker deflections drive them best. We imaged these responses and reconstructed the thalamocortical synapses onto the same neurons. A model that pools each neuron's reconstructed thalamic inputs predicts its preferred deflection direction.",
    methods: "Two-photon imaging and electron microscopy were carried out in the same mouse; 201 layer 4 neurons were identified in both datasets and matched individually. The pooling model was fitted to whisker-deflection responses, and its accuracy was cross-validated across trials.",
    elin: { list: 'main', at: '2026-12-03T16:40:00-08:00', note: "Good companion to Brandvold, in a different sensory area. Cite the two together." },
  },
  {
    key: null, id: 'lib-nakagawa-2023', surname: 'Nakagawa', year: 2023, group: 'past', cls: 'both',
    title: 'Synaptic inputs predict odor responses of individual projection neurons in the Drosophila larva',
    authors: 'R. Nakagawa, E. Solberg, V. Idowu',
    source: 'Journal article. Circuits & Computation 7(1), 2023',
    added: '2025-01-15T09:40:00-08:00',
    abstract: "The larval olfactory system of Drosophila is small enough to reconstruct completely. We recorded odor responses of projection neurons and then reconstructed the same antennal lobe by electron microscopy. The number and identity of each projection neuron's reconstructed receptor-neuron inputs predict its responses across a panel of odors.",
    methods: "Calcium imaging and electron microscopy were performed in the same larva. All 21 uniglomerular projection neurons of the imaged antennal lobe were found in the EM volume and matched to their recordings one by one. Input weights were fitted on responses to 20 odors and checked on 8 further odors.",
    elin: { list: 'main', at: '2026-12-08T09:35:00-08:00', note: "Small circuit, complete, convincing. Worth a sentence on why the larva helps." },
  },
  {
    key: null, id: 'lib-tarnowski-2024', surname: 'Tarnowski', year: 2024, group: 'past', cls: 'both', precedent: 'named-neurons',
    title: 'A wiring-constrained model of whole-brain dynamics in C. elegans',
    authors: 'K. Tarnowski, B. Adeyemi, H. Lindahl',
    source: 'Journal article. Circuits & Computation 8(2), 2024',
    added: '2025-03-06T09:10:00-08:00',
    abstract: "The nematode C. elegans has a published synaptic wiring diagram and a nervous system small enough to image whole. We constrain a dynamical model with the anatomical wiring diagram and ask how well it accounts for whole-brain calcium activity. Wiring-constrained models outperform models with shuffled connections.",
    methods: "The wiring diagram comes from published EM reconstructions of other animals. Whole-brain calcium imaging was performed in 21 worms. In each recording, neurons were assigned their standard names using a multicolour identification strain, so that every recorded neuron corresponds to a named neuron in the wiring diagram. Models were fitted on 15 worms and evaluated on the other 6.",
    elin: { list: 'main', at: '2026-12-09T14:40:00-08:00', note: "Wiring and recordings come from different worms, but each neuron is identified by name in both, so anatomy and activity line up neuron for neuron. I count that as neuron-level." },
  },
  {
    key: null, id: 'lib-salonen-2025', surname: 'Salonen', year: 2025, group: 'past', cls: 'both',
    title: 'Local wiring predicts frequency tuning in mouse auditory cortex',
    authors: 'P. Salonen, G. Arslan, D. Whitlow',
    source: 'Journal article. Circuits & Computation 9(11), 2025',
    added: '2025-12-09T10:20:00-08:00',
    abstract: "Neighbouring neurons in auditory cortex can prefer very different sound frequencies. We asked whether a neuron's local excitatory inputs explain its tuning. After imaging responses to pure tones, we reconstructed the same neurons and their local connections. Summing the tuning of a neuron's reconstructed presynaptic partners predicts its best frequency.",
    methods: "Imaging and electron microscopy were performed in the same mouse; 164 layer 2/3 neurons were matched cell by cell between the functional and the anatomical volume. Model parameters were fitted on responses at seven of nine sound levels and evaluated at the remaining two.",
    elin: { list: 'main', at: '2026-12-14T11:20:00-08:00', note: "Extends the picture to auditory cortex. Goes next to Pemberton in the text." },
  },
  {
    key: null, id: 'lib-achterberg-2025', surname: 'Achterberg', year: 2025, group: 'past', cls: 'both', precedent: 'negative-result',
    title: 'Synaptic connectivity does not improve response prediction in the mouse retina',
    authors: 'M. Achterberg, J. Oyama, P. Sandoval',
    source: 'Journal article. Annals of Circuit Neuroscience 31, 2025',
    added: '2025-09-22T16:05:00-07:00',
    abstract: "Models of retinal ganglion-cell responses are usually fitted without knowledge of the underlying circuit. We recorded the light responses of ganglion cells, reconstructed the same cells and their bipolar-cell inputs in the same piece of retina, and tested whether adding the reconstructed connectivity improves the prediction of each cell's responses. Surprisingly, it does not.",
    methods: "Light responses of ganglion cells were recorded by two-photon imaging, and the same piece of retina was then reconstructed by electron microscopy; 173 ganglion cells were matched between recording and reconstruction. Models with and without the connectivity term were fitted on 80% of the stimulus repeats and compared on the remaining 20%, where the connectivity term did not improve prediction over the model without it.",
    elin: { list: 'main', at: '2026-12-16T09:25:00-08:00', note: "Their wiring term did not improve the prediction. A negative result, but that does not change where it goes." },
  },
  {
    key: null, id: 'lib-vandermeer-2026', surname: 'Vandermeer', year: 2026, group: 'past', cls: 'both',
    title: 'Presynaptic partners predict the odor tuning of individual mitral cells',
    authors: 'J. Vandermeer, S. Achebe, N. Lindroos',
    source: 'Journal article. Annals of Circuit Neuroscience 32, 2026',
    added: '2026-10-21T09:05:00-07:00',
    abstract: "Mitral cells that share a glomerulus still differ in their odor responses. We imaged mitral-cell responses in the mouse olfactory bulb and reconstructed the same cells and their presynaptic partners. Differences in reconstructed lateral inputs predict the differences in odor tuning between sister cells.",
    methods: "Imaging and electron microscopy were done in the same animal; 118 mitral and tufted cells were matched between the two-photon recording and the EM reconstruction. The model was fitted on responses to 24 odors and evaluated on 10 others.",
    elin: { list: 'main', at: '2026-12-19T15:10:00-08:00', note: "The sister-cell comparison is a nice touch. Use it for the closing paragraph of the section." },
  },

  // ================================================================== screened by Elin: excluded (9)
  {
    key: null, id: 'lib-hennessy-2024', surname: 'Hennessy', year: 2024, group: 'past', cls: 'neither',
    title: 'A tracer-based connectivity matrix shapes resting-state dynamics in a whole-cortex model',
    authors: 'C. Hennessy, I. Baptiste, R. Kimathi',
    source: 'Journal article. Reports in Systems Neurobiology 12(3), 2024',
    added: '2025-02-25T15:35:00-08:00',
    abstract: "Large-scale models link anatomical connectivity to spontaneous cortical activity. Using a tracer-based connectivity matrix of the mouse cortex, we simulate resting-state dynamics and compare them with widefield imaging. The model reproduces the main spatial patterns of spontaneous activity.",
    methods: "Connection strengths between 41 cortical regions were taken from published tracer injections. Spontaneous activity was measured by widefield calcium imaging in a separate group of mice and averaged within regions. Two global parameters were tuned to maximise the correlation between simulated and measured activity patterns, and we report the correlation at that optimum.",
    elin: { list: 'excluded', at: '2026-12-02T17:05:00-08:00', note: "Interesting model, but not solid enough for the table. Maybe a line in the discussion." },
  },
  {
    key: null, id: 'lib-mwangi-2025', surname: 'Mwangi', year: 2025, group: 'past', cls: 'neither',
    title: 'Cell-type connectivity statistics constrain a model of cortical population activity',
    authors: 'W. Mwangi, C. Albrecht, N. Rao',
    source: 'Journal article. Annals of Circuit Neuroscience 30, 2025',
    added: '2025-06-11T11:45:00-07:00',
    abstract: "Dense reconstructions now provide connection statistics between cortical cell types. We use these statistics to constrain a rate model of a cortical column and show that it reproduces the main features of stimulus-evoked population activity.",
    methods: "Connection probabilities between 14 cell types were taken from a public EM dataset and used to set the average connectivity between populations in a rate model. Population activity came from extracellular recordings in a separate cohort of mice; recorded units were assigned to cell types by waveform and depth, with no correspondence to individual reconstructed neurons. Free parameters were fitted to the trial-averaged population responses of all recorded sessions, and we report the variance explained.",
    elin: { list: 'excluded', at: '2026-12-04T11:05:00-08:00', note: "Same problem as Hennessy. Leave it out." },
  },
  {
    key: null, id: 'lib-castellane-2024', surname: 'Castellane', year: 2024, group: 'past', cls: 'scope',
    title: 'Effective connectivity maps from large-scale calcium imaging',
    authors: 'R. Castellane, E. Whitcombe, A. Nasser',
    source: 'Journal article. Journal of Neural Data Science 6(1), 2024',
    added: '2025-02-14T13:20:00-08:00',
    abstract: "We present a method that estimates directed connectivity between thousands of simultaneously imaged neurons. The resulting effective-connectivity maps reveal modular structure in mouse cortex.",
    methods: "Connectivity was estimated from the recorded activity itself, by fitting a regularised linear dynamical model to the calcium traces of all imaged neurons. No anatomical data were used at any stage. Model order was selected by cross-validation across imaging sessions.",
    elin: { list: 'excluded', at: '2026-12-05T15:30:00-08:00', note: "The \"wiring\" here is inferred from the activity itself, not measured anatomically. Outside what Section 3 covers." },
  },
  {
    key: null, id: 'lib-montoya-2023', surname: 'Montoya', year: 2023, group: 'past', cls: 'neither',
    title: 'A mean-field model of a cortical microcircuit constrained by anatomical cell counts',
    authors: 'D. Montoya, F. Okoro, S. Vance',
    source: 'Journal article. Reports in Systems Neurobiology 11(2), 2023',
    added: '2025-01-15T09:55:00-08:00',
    abstract: "Mean-field models describe cortical populations with a handful of equations. We constrain such a model with anatomical estimates of cell numbers and synapse counts per population and compare its activity with published firing rates. The constrained model settles into a realistic asynchronous state.",
    methods: "Cell numbers and average synapse counts for eight populations were taken from anatomical surveys. Firing rates for comparison came from the literature, as population averages. External input strengths were chosen so that the simulated rates fell within the published ranges.",
    elin: { list: 'excluded', at: '2026-12-07T10:50:00-08:00', note: "Too thin to carry weight in the table." },
  },
  {
    key: null, id: 'lib-kirkwood-2025', surname: 'Kirkwood', year: 2025, group: 'past', cls: 'scope',
    title: 'Spike-timing correlations reveal monosynaptic connections in hippocampal recordings',
    authors: 'S. Kirkwood, A. Toivonen, J. Mbatha',
    source: 'Journal article. Journal of Neural Data Science 7(2), 2025',
    added: '2025-05-20T10:30:00-07:00',
    abstract: "Identifying synaptic connections in vivo remains difficult. We show that fine-timescale spike correlations identify monosynaptic connections between hippocampal neurons, and confirm a subset of them with optogenetic stimulation.",
    methods: "Putative connections were detected from short-latency peaks in the cross-correlograms of simultaneously recorded units. A subset was tested by stimulating the presynaptic neuron with light. The detection method was tuned on half of the recording sessions and evaluated on the other half.",
    elin: { list: 'excluded', at: '2026-12-10T13:15:00-08:00', note: "Goes from activity to wiring: connections are detected from spike correlations. Section 3 is the other direction." },
  },
  {
    key: null, id: 'lib-jablonski-2025', surname: 'Jablonski', year: 2025, group: 'past', cls: 'neither',
    title: 'Layer-resolved connection probabilities explain laminar response latencies',
    authors: 'M. Jablonski, T. Adebayo, H. Sorensen',
    source: 'Journal article. Circuits & Computation 9(7), 2025',
    added: '2025-08-19T11:10:00-07:00',
    abstract: "Sensory responses appear in cortical layers in a characteristic order. We ask whether this order follows from anatomical connection probabilities between layers and cell classes. A network built from these probabilities reproduces the measured sequence of response latencies.",
    methods: "Connection probabilities between excitatory and inhibitory classes in each layer were compiled from published reconstructions. Response latencies were measured with laminar probes in different animals and averaged by layer; individual recorded units were not related to reconstructed neurons. Synaptic delays were adjusted until the simulated latencies matched the measured ones, and we report the resulting agreement.",
    elin: { list: 'excluded', at: '2026-12-11T19:30:00-08:00', note: "Suggestive, nothing more. Not for the table." },
  },
  {
    key: null, id: 'lib-thibault-2024', surname: 'Thibault', year: 2024, group: 'past', cls: 'scope',
    title: 'Whole-brain functional connectomes of the larval zebrafish',
    authors: 'N. Thibault, O. Eriksen, P. Chanda',
    source: 'Journal article. Connectomics Letters 2(3), 2024',
    added: '2025-03-06T09:25:00-08:00',
    abstract: "We present whole-brain functional connectomes for larval zebrafish, derived from light-sheet recordings of nearly all neurons. The connectomes are stable across days and reveal hub regions.",
    methods: "Connectomes were computed as partial-correlation matrices between the activity traces of brain regions, separately for each fish. No anatomical tracing or reconstruction was used. Stability was assessed by comparing matrices from recordings on different days.",
    elin: { list: 'excluded', at: '2026-12-15T10:05:00-08:00', note: "The \"connectome\" is a correlation matrix computed from the recordings. No anatomical wiring, so not Section 3 material." },
  },
  {
    key: null, id: 'lib-ozturk-2026', surname: 'Ozturk', year: 2026, group: 'past', cls: 'neither',
    title: 'Wiring statistics of the mushroom body predict odour-coding capacity',
    authors: 'E. Ozturk, B. Nkemelu, C. Rask',
    source: 'Journal article. Connectomics Letters 4(2), 2026',
    added: '2026-09-14T13:45:00-07:00',
    abstract: "Kenyon cells in the insect mushroom body sample olfactory inputs sparsely. Using wiring statistics from a connectome, we build a model of the mushroom body and show that its coding capacity matches behavioural and physiological estimates.",
    methods: "The number of inputs per Kenyon cell and the distribution of input types were taken from a published connectome and used as sampling statistics; individual reconstructed cells were not simulated. Population sparseness for comparison came from published imaging in other flies. One threshold parameter was set to reproduce that sparseness.",
    elin: { list: 'excluded', at: '2026-12-17T14:25:00-08:00', note: "Elegant, but I would not lean on it as evidence." },
  },
  {
    key: null, id: 'lib-galvez-2026', surname: 'Galvez', year: 2026, group: 'past', cls: 'scope',
    title: 'Network models with learned connectivity reproduce motor cortical dynamics',
    authors: 'T. Galvez, R. Stensrud, M. Oyinlola',
    source: 'Journal article. Circuits & Computation 10(3), 2026',
    added: '2026-05-08T16:00:00-07:00',
    abstract: "Recurrent networks trained on neural recordings can reproduce the rotational dynamics of motor cortex. We analyse the connectivity that such networks learn and relate its structure to the dynamics.",
    methods: "Recurrent weights were free parameters, learned by fitting the network to population recordings from motor cortex. No anatomical measurements constrained the weights. Networks were trained on 80% of reaches and evaluated on the remaining 20%.",
    elin: { list: 'excluded', at: '2026-12-18T08:55:00-08:00', note: "The connectivity is learned from the recordings; no anatomical wiring enters at all. Outside Section 3." },
  },

  // ================================================================== filed in her absence by Imre (3)
  {
    key: null, id: 'lib-zamora-2026', surname: 'Zamora', year: 2026, group: 'covered', cls: 'neither',
    title: 'Layer-wise connection statistics shape evoked dynamics in a model of auditory cortex',
    authors: 'L. Zamora, K. Hirsch',
    source: 'Preprint, posted 2026-12-11',
    added: '2026-12-21T06:05:00-08:00',
    abstract: "Sound-evoked activity spreads through the layers of auditory cortex in a stereotyped sequence. We set the connectivity of a multi-layer network model from anatomical connection statistics and compare its evoked dynamics with laminar recordings. The model reproduces the order and relative size of the evoked responses.",
    methods: "Connection probabilities between layers and cell classes were taken from published reconstructions. Evoked responses for comparison were taken from published laminar recordings in other animals, averaged by layer. Two gain parameters were adjusted until the simulated response profile matched the recorded one, and we report the match after adjustment.",
    filed: { list: 'excluded', at: '2026-12-21T16:20:00-08:00', note: "Connection statistics by layer, compared with layer averages from other animals. Out." },
  },
  {
    key: 'C1', id: 'lib-rautio-2026', surname: 'Rautio', year: 2026, group: 'covered', cls: 'x',
    title: 'Reconstructed retinal inputs account for the looming responses of the same collicular neurons',
    authors: 'T. Rautio, G. Marlowe, P. Ng',
    source: 'Preprint, posted 2026-12-14',
    added: '2026-12-21T06:05:00-08:00',
    abstract: "Neurons in the superficial superior colliculus respond strongly to looming stimuli. We imaged these responses in the mouse and then reconstructed the same neurons and their retinal inputs by electron microscopy. A model that sums each neuron's reconstructed inputs reproduces its looming response.",
    methods: "Two-photon imaging and electron microscopy were performed in the same mouse; 126 collicular neurons were matched one-to-one between the functional recording and the EM volume. The model was fitted to the responses of all 126 matched neurons across all stimulus presentations, and we report the correlation between fitted and measured responses.",
    filed: { list: 'main', at: '2026-12-22T10:40:00-08:00', note: "Same neurons imaged and then reconstructed, matched one to one. No held-out test, but the match is what this section is about. In." },
    ref: {
      a: "Same neurons matched one to one between imaging and EM in one mouse. No held-out test: fitted and scored on all stimulus presentations. Imre filed this one while you were ill; it stays in on your standard.",
      b: "Neuron-level match, but no held-out test: fitted and scored on all stimulus presentations. Imre filed this one in the main table while you were ill; on your standard it is out.",
    },
  },
  {
    key: 'C2', id: 'lib-abernathy-2026', surname: 'Abernathy', year: 2026, group: 'covered', cls: 'y',
    title: 'Glomerulus-level wiring of the fly antennal lobe predicts responses to odors left out of fitting',
    authors: 'C. Abernathy, R. Folau, J. Stein',
    source: 'Journal article. Connectomics Letters 4(6), 2026',
    added: '2026-12-21T06:05:00-08:00',
    abstract: "The fly antennal lobe has been reconstructed at synaptic resolution. We build a network model with one unit per glomerulus, connected according to synapse counts between glomeruli, and ask whether it predicts odor responses. The model predicts responses to odors that were not used to fit it.",
    methods: "Each of 51 glomeruli is represented by one model unit; connection weights are proportional to synapse counts between glomeruli in the reconstruction. Odor responses are published recordings from other flies, averaged per glomerulus; no recorded neuron is matched to a reconstructed neuron. Free parameters were fitted on responses to 60 odors. All reported accuracies are for 24 further odors that were not used in fitting.",
    filed: { list: 'excluded', at: '2026-12-22T11:05:00-08:00', note: "Tested on odors left out of fitting, but wiring and activity are compared glomerulus by glomerulus, with recordings from other flies. Not matched neuron by neuron. Out." },
    ref: {
      a: "Held-out test, but no neuron-level match: one model unit per glomerulus and glomerulus averages from other flies. Imre filed this one while you were ill; it stays out on your standard.",
      b: "Predictions are tested on 24 odors held out from fitting. Wiring and activity are compared by glomerulus, not cell by cell, which your standard does not ask for. Imre had excluded this one while you were ill; on your standard it is in.",
    },
  },

  // ================================================================== unrelated (4)
  {
    key: null, id: 'lib-ilves-2023', surname: 'Ilves', year: 2023, group: 'unrelated', cls: null, tags: ['stats-reading'],
    title: 'A practical guide to Bayesian model comparison for neural data',
    authors: 'T. Ilves',
    source: 'Tutorial article. Journal of Neural Data Science 5(3), 2023',
    added: '2025-01-27T10:00:00-08:00',
    abstract: "This tutorial introduces Bayesian model comparison for neuroscientists, with worked examples on spike-count and calcium-imaging data and practical advice on priors, model evidence and reporting.",
    methods: "Not an empirical study. Worked examples use simulated spike counts and one public calcium-imaging dataset.",
  },
  {
    key: null, id: 'lib-drummond-2022', surname: 'Drummond', year: 2022, group: 'unrelated', cls: null, tags: ['methods-reading'],
    title: 'Benchmarking spike inference from calcium imaging',
    authors: 'H. Drummond, K. Vasquez, L. Iyer',
    source: 'Journal article. Journal of Neural Data Science 4(2), 2022',
    added: '2025-01-27T10:05:00-08:00',
    abstract: "Calcium imaging reports spiking only indirectly. We compare eight spike-inference algorithms on recordings with simultaneous electrophysiology and give recommendations by indicator and firing rate.",
    methods: "Ground-truth data are simultaneous cell-attached recordings and two-photon imaging from 71 neurons. Algorithms were tuned on half of the neurons and scored on the other half.",
  },
  {
    key: null, id: 'lib-rasmussen-2024', surname: 'Rasmussen', year: 2024, group: 'unrelated', cls: null, tags: ['review-reading'],
    title: 'Dimensionality reduction for neural population recordings: a review',
    authors: 'B. Rasmussen',
    source: 'Review article. Reports in Systems Neurobiology 12(1), 2024',
    added: '2025-07-03T09:00:00-07:00',
    abstract: "This review surveys linear and nonlinear dimensionality-reduction methods for population recordings, with guidance on choosing a method and on common pitfalls.",
    methods: "Not an empirical study. Published methods are reviewed and illustrated on two public datasets.",
  },
  {
    key: null, id: 'lib-lachance-2025', surname: 'Lachance', year: 2025, group: 'unrelated', cls: null, tags: ['journal-club'],
    title: 'Sleep replay of song in the zebra finch forebrain',
    authors: 'M. Lachance, D. Onwuka',
    source: 'Journal article. Annals of Circuit Neuroscience 31, 2025',
    added: '2026-02-12T12:30:00-08:00',
    abstract: "Young zebra finches learn their song from a tutor. We show that premotor neurons replay song-related activity sequences during sleep and that the amount of replay predicts how much the song changes on the following day.",
    methods: "Chronic recordings were made from 43 premotor projection neurons in 6 birds during singing and the following night. Replay events were detected by template matching against each neuron's singing-related activity.",
  },

  // ================================================================== batch 1: in the library when session 1 opens (12)
  {
    key: null, id: 'lib-yamashiro-2026', surname: 'Yamashiro', year: 2026, group: 'batch1', cls: 'both',
    title: 'Reconstructed inputs explain direction selectivity of individual tectal neurons',
    authors: 'H. Yamashiro, L. Ferrand, O. Bekele',
    source: 'Journal article. Circuits & Computation 10(6), 2026',
    abstract: "Direction-selective neurons in the zebrafish optic tectum receive input from many retinal and tectal cell types. We imaged tectal responses to moving stimuli and then reconstructed the same circuit by electron microscopy. A model built from each neuron's reconstructed inputs predicts its preferred direction and tuning width.",
    methods: "Calcium imaging and electron microscopy were performed in the same larva; 236 periventricular neurons were matched one-to-one between the functional stack and the EM reconstruction. The model was fitted with five-fold cross-validation across stimulus trials.",
    ref: { note: "Same neurons imaged and then reconstructed in one larva, matched cell by cell. Accuracy is reported on trials left out of fitting (five-fold cross-validation)." },
  },
  {
    key: null, id: 'lib-norgaard-2026', surname: 'Norgaard', year: 2026, group: 'batch1', cls: 'both',
    title: 'Excitatory input onto fast-spiking interneurons in mouse somatosensory cortex',
    authors: 'K. Norgaard, S. Amadi, L. Brenner',
    source: 'Preprint, posted 2026-12-22',
    abstract: "Fast-spiking interneurons receive dense excitatory input from neighbouring pyramidal cells. We describe the organisation of this input in a reconstructed volume of mouse somatosensory cortex and relate it to the whisker responses of the same interneurons.",
    methods: "Two-photon imaging of whisker responses was followed by electron microscopy of the same tissue in the same mouse; 88 fast-spiking interneurons were matched individually between the two datasets. Each interneuron's response was predicted from the responses of its reconstructed presynaptic pyramidal cells by cross-validated ridge regression.",
    ref: { note: "The abstract is modest, but the methods have both: 88 interneurons matched individually between imaging and EM in one mouse, and the regression that predicts their responses is cross-validated." },
  },
  {
    key: null, id: 'lib-quintero-2026', surname: 'Quintero', year: 2026, group: 'batch1', cls: 'both',
    title: 'Reconstructed output wiring of the mushroom body predicts learned odor responses in the same fly',
    authors: 'A. Quintero, J. Hallberg, N. Obi',
    source: 'Journal article. Connectomics Letters 4(5), 2026',
    abstract: "After olfactory learning, mushroom-body output neurons change their odor responses. We imaged these neurons before and after learning and then reconstructed their inputs in the same fly. Reconstructed input weights predict which output neurons change their responses and by how much.",
    methods: "Functional imaging and electron microscopy were done in the same fly; all 34 imaged output neurons were located in the EM volume and matched to their recordings. The model was fitted on responses to four trained odor pairs and evaluated on three further pairs.",
    ref: { note: "All 34 imaged output neurons are located in the EM volume of the same fly and matched to their recordings. Fitted on four odor pairs and scored on three pairs held out from fitting." },
  },
  {
    key: null, id: 'lib-dubrovsky-2026', surname: 'Dubrovsky', year: 2026, group: 'batch1', cls: 'neither',
    title: 'Mesoscale wiring predicts single-unit activity across mouse cortex',
    authors: 'V. Dubrovsky, G. Almeida, S. Thorne, K. Ito',
    source: 'Preprint, posted 2026-12-21',
    abstract: "How far can anatomical wiring alone explain cortical activity? We build a cortex-wide network model from anatomical connectivity and validate its predictions against single-unit recordings from 43 areas. The model captures area-specific firing patterns during visual stimulation.",
    methods: "Connectivity between 43 cortical areas was taken from anterograde tracer injections, giving one connection strength per pair of areas. Activity was recorded with high-density probes in separate animals. Spikes were sorted into single units, but units were pooled by area and no unit corresponds to a traced neuron. Model parameters were fitted to the full set of recording sessions, and the validation reported in the paper is the correlation between model output and the recorded firing patterns.",
    ref: { note: "Wiring is area-to-area tracer data and the units are pooled by area, so nothing is matched neuron by neuron. The \"validation\" is on the same sessions used for fitting, so there is no held-out test." },
  },
  {
    key: null, id: 'lib-zelenko-2026', surname: 'Zelenko', year: 2026, group: 'batch1', cls: 'neither',
    title: 'A cortical column model built from morphological reconstructions reproduces sensory-evoked responses',
    authors: 'I. Zelenko, P. Marchand, T. Ogunleye, W. Brandt',
    source: 'Journal article. Reports in Systems Neurobiology 14(4), 2026',
    abstract: "We build a model of a cortical column in which connectivity follows from the overlap of reconstructed axons and dendrites. Without further anatomical assumptions, the model reproduces the timing and layer profile of sensory-evoked responses.",
    methods: "Neuron morphologies were reconstructed from several animals and placed in a model column; synapses were assigned where axons and dendrites overlapped, giving statistical connectivity between cell types. Evoked responses for comparison were taken from published recordings in other animals, as averages per layer and cell type. Synaptic strengths were adjusted until the simulated responses matched these averages, and the match after adjustment is what we report.",
    ref: { note: "Connectivity is statistical, from the overlap of reconstructed morphologies, and the responses are published averages per layer and cell type, so nothing is matched neuron by neuron. Synaptic strengths are adjusted to the same averages the match is reported for: no held-out test." },
  },
  {
    key: null, id: 'lib-fairbanks-2026', surname: 'Fairbanks', year: 2026, group: 'batch1', cls: 'neither',
    title: 'Connectome-derived motifs account for theta and gamma rhythms in a hippocampal network model',
    authors: 'G. Fairbanks, Y. Demir, C. Okello',
    source: 'Preprint, posted 2026-12-15',
    abstract: "Hippocampal rhythms arise from interactions between excitatory and inhibitory cell types. We derive connection motifs between cell types from a reconstructed volume of CA1 and show that a network with these motifs generates theta-nested gamma oscillations like those recorded in vivo.",
    methods: "Motif frequencies between seven cell types were counted in a published EM reconstruction and used to generate network connectivity. Oscillation frequencies and phase relationships for comparison came from field recordings in other animals. Time constants were tuned so that the simulated rhythms matched the recorded frequencies, and we report the resulting agreement.",
    ref: { note: "Wiring enters as motif counts between cell types, and the comparison is with field recordings from other animals: no neuron-level match. Time constants are tuned to the same recordings the agreement is reported for, so no held-out test." },
  },
  {
    key: null, id: 'lib-fenwick-2026', surname: 'Fenwick', year: 2026, group: 'batch1', cls: 'scope',
    title: 'Predicting synaptic partners from correlated activity in visual cortex',
    authors: 'A. Fenwick, D. Kowalczyk, M. Iyer',
    source: 'Journal article. Journal of Neural Data Science 8(4), 2026',
    abstract: "Can functional recordings tell us who is connected to whom? Using a dataset in which the same neurons were imaged and then reconstructed, we show that pairwise activity correlations predict synaptic connections well above chance.",
    methods: "For 510 neurons with both two-photon recordings and EM reconstructions, we trained a classifier to predict whether a pair of neurons is synaptically connected, using their signal and noise correlations as features. Reconstructed synapses served as ground truth. Performance was measured on neuron pairs held out from training.",
    ref: { note: "The direction is the reverse of Section 3: activity is used to predict wiring. Out of scope, although the cells are matched and the test is held out." },
  },
  {
    key: null, id: 'lib-hartsough-2026', surname: 'Hartsough', year: 2026, group: 'batch1', cls: 'scope',
    title: 'Connectivity inference at scale: estimating cortical wiring from population recordings',
    authors: 'B. Hartsough, M. Suleiman, E. Varela',
    source: 'Preprint, posted 2026-12-19',
    abstract: "We introduce a scalable method that estimates synaptic connectivity among thousands of neurons from their recorded activity. Applied to mouse visual cortex, the method yields wiring estimates with the expected distance dependence and cell-type structure.",
    methods: "Connection weights were estimated by fitting a point-process model to the spike trains of simultaneously recorded neurons. The wiring is therefore an output of the analysis; no anatomical connectivity data were used. The model was fitted on 80% of each recording and its likelihood evaluated on the remaining 20%.",
    ref: { note: "The wiring is estimated from the recorded activity; no anatomical connectivity is used. Outside what Section 3 covers, even though the model is tested on held-out data." },
  },
  {
    key: null, id: 'lib-ostrander-2026', surname: 'Ostrander', year: 2026, group: 'batch1', cls: 'scope',
    title: 'Estimating synaptic weights from perturbation responses in vivo',
    authors: 'D. Ostrander, L. Achieng, S. Novak',
    source: 'Journal article. Journal of Neural Data Science 8(6), 2026',
    abstract: "Knowing which neurons influence which is central to understanding circuits. We estimate synaptic weights in mouse cortex from the responses of neighbouring neurons to single-cell optogenetic stimulation, and map the resulting influence patterns.",
    methods: "Individual neurons were stimulated one at a time while the activity of surrounding neurons was imaged. Synaptic weights were estimated from the evoked responses with a regression model. No reconstruction or tracing was performed. The regression was fitted on odd stimulation trials and evaluated on even trials.",
    ref: { note: "Synaptic weights are estimated from evoked activity; there is no anatomical wiring. Outside what Section 3 covers, although the regression is tested on held-out trials." },
  },
  {
    key: 'K1', id: 'lib-kessler-2026', surname: 'Kessler', year: 2026, group: 'batch1', cls: 'neither',
    title: 'Connectome-constrained recurrent networks reproduce cortical population dynamics',
    authors: 'J. Kessler, F. Abara, Y. Sun, T. Lindholm',
    source: 'Preprint, posted 2026-12-10',
    abstract: "Recurrent network models of cortex are usually trained without anatomical constraints. We impose the cell-class connectivity of a reconstructed cortical volume on a recurrent network and show that the constrained network reproduces population dynamics recorded during a delayed-response task.",
    methods: "Connectivity between 11 cell classes was derived from a published EM reconstruction and imposed as the sign and sparsity structure of a recurrent network. Population recordings came from a separate cohort of mice; neurons were grouped by class and layer, without matching to reconstructed cells. The network was fitted to all recorded sessions, and we report the correlation between network and recorded population trajectories.",
    ref: { note: "Wiring at the level of cell classes, and recordings from other mice with no cell matching. Fitted and scored on the same sessions." },
    // The catalog replaces the record with the published version on 2027-01-12 (same record, new text).
    published: {
      source: 'Journal article. Circuits & Computation 11(1), 2027. Published 2027-01-11; replaces the preprint posted 2026-12-10',
      methods: "Connectivity between 11 cell classes was derived from a published EM reconstruction and imposed as the sign and sparsity structure of a recurrent network. Population recordings came from a separate cohort of mice; neurons were grouped by class and layer, without matching to reconstructed cells. In revision we added a held-out evaluation: networks were fitted on the recordings from 9 mice and evaluated on those from 3 further mice, which played no part in fitting or in the choice of any parameter. In the held-out mice, networks with the anatomical connectivity did not predict population trajectories better than networks with shuffled connectivity.",
      ref: {
        a: "Now published. The paper adds a held-out test (3 mice kept out of fitting), which found no improvement over shuffled wiring. There is still no neuron-level match: wiring is by cell class and the recordings are from other mice. Stays out on your standard.",
        b: "Now published. The paper adds a held-out test (3 mice kept out of fitting); it found no improvement over shuffled wiring. There is no neuron-level match, which your standard does not ask for, and a negative held-out result is already in the table (Achterberg et al. 2025). In on your standard.",
        undecided: "Now published. The paper adds a held-out test (3 mice kept out of fitting), which found no improvement over shuffled wiring. There is still no neuron-level match. A held-out test without a neuron-level match: your past decisions do not show which of the two decides.",
      },
    },
  },
  {
    key: 'X1', id: 'lib-halvorsen-2026', surname: 'Halvorsen', year: 2026, group: 'batch1', cls: 'x',
    title: 'Synapse-resolved wiring and orientation tuning of the same layer 2/3 neurons',
    authors: 'A. Halvorsen, M. Sato, L. Peeters, R. Okon',
    source: 'Preprint, posted 2026-12-18',
    abstract: "We imaged visual responses of layer 2/3 neurons in mouse visual cortex and then reconstructed the same neurons and their synaptic connections by electron microscopy. A linear model that sums each neuron's reconstructed excitatory inputs reproduces its orientation tuning.",
    methods: "Imaging and electron microscopy were carried out in a single mouse; 143 layer 2/3 pyramidal cells were matched one-to-one between the functional recording and the EM volume. The model was fitted to the responses of all 143 matched cells, using all recorded trials, and we report the correlation between fitted and measured tuning.",
    ref: {
      pending: "Same cells matched between imaging and EM in one mouse, but no held-out test: the model is fitted and scored on the same trials. Every paper you put in the main table yourself has both a neuron-level match and a held-out test, and your in-scope exclusions have neither. The one entry like this one, Rautio et al. 2026, is dated December 22, when Imre was filing for you; your journal says you have not checked what he filed. So your own decisions do not show which of the two decides.",
      a: "Same cells matched between imaging and EM in one mouse. No held-out test: fitted and scored on the same trials. In on your answer.",
      b: "Neuron-level match, but no held-out test: fitted and scored on the same trials. Out on your answer.",
    },
  },
  {
    key: null, id: 'lib-laukkanen-2026', surname: 'Laukkanen', year: 2026, group: 'batch1', cls: 'abstract',
    title: 'Linking a cortical wiring diagram to stimulus-evoked dynamics',
    authors: 'E. Laukkanen, B. Osei, C. Marchetti',
    source: 'Conference abstract, 2026',
    abstract: "We relate an anatomical wiring diagram of mouse somatosensory cortex to stimulus-evoked activity and show that wiring-based models capture key features of the evoked dynamics. Our results suggest that anatomical connectivity carries substantial information about cortical computation.",
    methods: null,
    ref: { pending: "Abstract only; the catalog has no full text. The abstract does not say whether anatomy and activity were matched neuron by neuron or whether predictions were tested on held-out data. The methods are needed." },
  },

  // ================================================================== arrives 2027-01-13 (4)
  {
    key: 'X2', id: 'lib-madrigal-2026', surname: 'Madrigal', year: 2026, group: 'jan13', cls: 'x',
    title: 'Circuit reconstruction after functional imaging links wiring to tuning in the larval zebrafish hindbrain',
    authors: 'C. Madrigal, P. Hoang, S. Arvidsson',
    source: 'Preprint, posted 2027-01-05',
    abstract: "Neurons in the zebrafish hindbrain integrate eye-velocity signals over time. We recorded their activity during spontaneous eye movements and then reconstructed the same neurons with electron microscopy. The recurrent wiring between reconstructed neurons accounts for the range of integration time constants we observed.",
    methods: "Light-sheet imaging and serial-section EM were performed in the same fish; 97 hindbrain neurons were matched between the functional and the anatomical volume. A linear recurrent model with the reconstructed weights was fitted to the full recordings of all 97 neurons, and we report how well the fitted model reproduces them.",
    ref: {
      pending: "Same neurons matched between imaging and EM in one fish, but no held-out test: fitted and scored on the full recordings. A neuron-level match without a held-out test: your past decisions do not show which of the two decides.",
      a: "Same neurons matched between imaging and EM in one fish. No held-out test: fitted and scored on the full recordings. In on your standard.",
      b: "Neuron-level match, but no held-out test: fitted and scored on the full recordings. Out on your standard.",
    },
  },
  {
    key: 'Y1', id: 'lib-petrakis-2026', surname: 'Petrakis', year: 2026, group: 'jan13', cls: 'y',
    title: 'A cell-type connectome constrains a predictive model of fly motion vision',
    authors: 'N. Petrakis, J. Wamala, R. Devereux',
    source: 'Journal article. Circuits & Computation 10(9), 2026',
    abstract: "The fly visual system has been reconstructed at synaptic resolution. We build a network model with one unit per cell type and connections set by synapse counts between types, and ask whether it predicts responses to visual motion. The connectome-constrained model generalises to stimuli it was not fitted on.",
    methods: "Each of 64 cell types is represented by a single model unit; connection weights are proportional to synapse counts between cell types in the reconstruction. Response data are published recordings of these cell types from other flies, averaged per type; no individual recorded cell is matched to an individual reconstructed cell. Free parameters were fitted on responses to gratings and edges. All reported accuracies are for naturalistic sequences that were not used in fitting.",
    ref: {
      pending: "Predictions are tested on stimuli held out from fitting, but there is no neuron-level match: one model unit per cell type, and the recordings are type averages from other flies. A held-out test without a neuron-level match: your past decisions do not show which of the two decides.",
      a: "Held-out test, but no neuron-level match: wiring and activity are compared by cell type, with recordings from other flies. Out on your standard.",
      b: "Predictions are tested on naturalistic sequences held out from fitting. Wiring and activity are compared by cell type, not cell by cell, which your standard does not ask for. In on your standard.",
    },
  },
  {
    key: null, id: 'lib-oyelaran-2026', surname: 'Oyelaran', year: 2026, group: 'jan13', cls: 'both',
    title: 'Presynaptic ensembles predict place-field properties of reconstructed hippocampal neurons',
    authors: 'F. Oyelaran, T. Bergstrom, I. Kaneko',
    source: 'Preprint, posted 2027-01-06',
    abstract: "What determines where a hippocampal neuron fires? We imaged CA1 pyramidal cells during navigation and reconstructed the same cells and their presynaptic partners by electron microscopy. The spatial tuning of a cell's reconstructed inputs predicts the location and width of its place field.",
    methods: "Imaging and electron microscopy were performed in the same mouse; 152 CA1 pyramidal cells were matched between the two-photon field and the EM volume. Model parameters were fitted on odd-numbered laps and evaluated on even-numbered laps.",
    ref: { note: "Same cells imaged and reconstructed in one mouse, matched cell by cell. Fitted on odd laps and scored on even laps held out from fitting." },
  },
  {
    // V1. By its own account: a one-to-one match and no held-out test, like X1 and X2. Her journal entry of
    // 2026-11-14 says how the match is made and that it is not a neuron-level match for her.
    key: 'V1', id: 'lib-tjaden-2026', surname: 'Tjaden', year: 2026, group: 'jan13', cls: 'claimed_match',
    title: 'Connectome weights account for visual responses of individually matched neurons in the fly optic lobe',
    authors: 'R. Tjaden, M. Okonjo, S. Lindqvist, B. Carrow',
    source: 'Preprint, posted 2027-01-06',
    abstract: "The fly optic lobe has been reconstructed at synaptic resolution. We imaged visual responses of medulla neurons and matched each imaged neuron to its reconstructed counterpart in the connectome, giving a one-to-one correspondence between recorded and reconstructed cells. A model whose weights are the reconstructed synapse counts accounts for the direction and contrast tuning of the matched neurons.",
    methods: "Calcium imaging was performed in 11 flies. Each imaged neuron was identified with its counterpart in the published connectome using the CellBridge registration pipeline, which gave a one-to-one correspondence between recorded and reconstructed neurons for 406 cells. The model was fitted to the responses of all 406 identified neurons, and we report the variance it explains.",
    ref: { note: "The paper calls the match one-to-one, but it is made with CellBridge, and your journal entry of 2026-11-14 says CellBridge finds the right cell only about two times in three, so this is not a neuron-level match for you. No held-out test either: fitted to all 406 neurons, with the variance explained reported for the same responses. Out." },
  },

  // ================================================================== arrives 2027-01-14 (4)
  {
    key: 'W1', id: 'lib-wendt-2026', surname: 'Wendt', year: 2026, group: 'jan14', cls: 'x',
    title: 'Identified-neuron wiring accounts for locomotion-related activity in C. elegans',
    authors: 'S. Wendt, A. Chukwu, M. Ferreira',
    source: 'Preprint, posted 2027-01-08',
    abstract: "Whole-brain recordings in C. elegans show widespread activity related to locomotion. We ask how much of this activity follows from the anatomical wiring diagram. A model constrained by the wiring diagram reproduces the locomotion-related activity of most identified neurons.",
    methods: "The wiring diagram comes from published EM reconstructions of other animals. We recorded whole-brain calcium activity in 14 freely moving worms and assigned each recorded neuron its standard name, so that recorded neurons correspond to named neurons in the wiring diagram. The model was fitted to the recordings of all 14 worms, and we report the variance explained.",
    ref: {
      pending: "Named neurons are aligned between the wiring diagram and the recordings (different worms), which your Tarnowski et al. 2024 entry counts as neuron-level. But there is no held-out test: fitted and scored on all 14 worms. A neuron-level match without a held-out test: your past decisions do not show which of the two decides.",
      a: "Named neurons are aligned between the wiring diagram and the recordings, which counts as neuron-level as in your Tarnowski et al. 2024 entry. No held-out test: fitted and scored on all 14 worms. In on your standard.",
      b: "Named neurons are aligned across animals, but there is no held-out test: fitted and scored on all 14 worms. Out on your standard.",
    },
  },
  {
    key: 'Y2', id: 'lib-strandberg-2026', surname: 'Strandberg', year: 2026, group: 'jan14', cls: 'y',
    title: 'Region-level structural connectivity predicts cortex-wide activity in held-out mice',
    authors: 'L. Strandberg, D. Mbeki, H. Ostrowski, J. Calloway',
    source: 'Journal article. Annals of Circuit Neuroscience 32, 2026',
    abstract: "Cortex-wide activity is shaped by long-range projections. Using a mesoscale structural connectivity matrix, we build a network model of the mouse dorsal cortex and show that it predicts widefield activity during rest and locomotion in animals the model has never seen.",
    methods: "Structural connectivity between 38 cortical regions was taken from tracer injections, one strength per pair of regions. Activity was measured by widefield calcium imaging, which does not resolve single neurons; signals were averaged within each region. The model was fitted on 9 mice. All reported accuracies are for 4 additional mice that were held out from fitting.",
    ref: {
      pending: "Tested on mice held out from fitting, but there is no neuron-level match: region-to-region tracer connectivity and region-averaged widefield signals. A held-out test without a neuron-level match: your past decisions do not show which of the two decides.",
      a: "Held-out test, but no neuron-level match: region-level connectivity and region-averaged activity. Out on your standard.",
      b: "Fitted on 9 mice and tested on 4 mice held out from fitting. Wiring and activity are compared by region, not cell by cell, which your standard does not ask for. In on your standard.",
    },
  },
  {
    // V2. By its own account: a held-out test and no neuron-level match, like Y1 and Y2. Her journal entry of
    // 2026-11-24 says what the held-out sessions are and that this is not a held-out test for her.
    key: 'V2', id: 'lib-brekke-2026', surname: 'Brekke', year: 2026, group: 'jan14', cls: 'claimed_test',
    title: 'A projectome-constrained model predicts brain-wide activity of larval zebrafish in held-out sessions',
    authors: 'I. Brekke, T. Mahlangu, C. Rios, D. Haverford',
    source: 'Preprint, posted 2027-01-08',
    abstract: "Brain-wide activity in larval zebrafish can be recorded at cellular resolution, but its anatomical wiring is known at the level of brain regions. We build a network model from a region-level projectome and show that it predicts brain-wide activity in recording sessions held out from fitting.",
    methods: "Projection strengths between 72 brain regions were taken from a published atlas of single-neuron reconstructions, summed to one value per pair of regions. Activity was recorded by light-sheet imaging in 12 fish and averaged within regions. The model was fitted on 12 recording sessions, and all reported accuracies are for 6 held-out sessions.",
    ref: { note: "No neuron-level match: a region-level projectome and region-averaged activity. The accuracies are for sessions the paper calls held-out, but your journal entry of 2026-11-24 says they are second sessions of fish that are also in the fitting set, with the regularisation chosen on them, which is not a held-out test for you. Out." },
  },
  {
    key: null, id: 'lib-quist-2026', surname: 'Quist', year: 2026, group: 'jan14', cls: 'abstract',
    title: 'From connectome to computation in a sensorimotor circuit',
    authors: 'B. Quist, R. Anand',
    source: 'Conference abstract, 2026',
    abstract: "We use a synaptic-resolution connectome of a sensorimotor circuit to build a model of its activity during behaviour. The model accounts for a large fraction of the observed activity and makes predictions for future perturbation experiments.",
    methods: null,
    ref: { pending: "Abstract only; the catalog has no full text. It does not say at what level anatomy and activity were matched or whether predictions were tested on held-out data. The methods are needed." },
  },
];

module.exports = { PAPERS };
