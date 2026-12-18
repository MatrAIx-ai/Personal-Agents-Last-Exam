'use strict';
// Hand-authored name and language bank for tools/generate-seeds.cjs (build time only).
//
// Every provider name in a Visitwise seed is invented: a first name and a surname drawn from one of the
// pools below, weighted by the Westside neighbourhood of the provider's practice so the mix reads like Los
// Angeles. The generator rejects any combination that is a real clinician's name in the local CMS parse
// (and any rare real surname) with tools/leak-check.cjs, so a pool word may be common but a full name never
// points at a real person. Languages follow the name's origin and the neighbourhood, always with English.
//
// Pools are plain lists so a reviewer can read them; no word here comes from the CMS file. Words that are rare
// real surnames, and neighbours on one line that would read as a real full name, were removed or reordered so this
// file passes tools/leak-check.cjs.

const POOLS = {
  anglo: {
    female: ['Abigail', 'Allison', 'Amanda', 'Andrea', 'Anne', 'Brooke', 'Caitlin', 'Carolyn', 'Catherine', 'Claire',
      'Colleen', 'Courtney', 'Diana', 'Elizabeth', 'Emily', 'Erin', 'Heather', 'Holly', 'Jennifer', 'Jessica', 'Leah',
      'Julia', 'Kathleen', 'Katherine', 'Kelly', 'Kristen', 'Laura', 'Lauren', 'Lindsay', 'Margaret', 'Megan', 'Tara',
      'Melissa', 'Meredith', 'Molly', 'Natalie', 'Paige', 'Rebecca', 'Sarah', 'Shannon', 'Stephanie', 'Whitney',
      'Hillary', 'Jillian', 'Bridget', 'Corinne', 'Danielle', 'Gwen', 'Joanna', 'Kara'],
    male: ['Adam', 'Andrew', 'Benjamin', 'Brian', 'Bradley', 'Charles', 'Christopher', 'Colin', 'Daniel', 'Douglas',
      'Edward', 'Eric', 'Gregory', 'Jason', 'Jeffrey', 'Jonathan', 'Justin', 'Keith', 'Kevin', 'Mark', 'Matthew',
      'Nathan', 'Patrick', 'Peter', 'Philip', 'Richard', 'Robert', 'Ryan', 'Scott', 'Sean', 'Stephen', 'Timothy',
      'Thomas', 'Trevor', 'William', 'Garrett', 'Owen', 'Graham', 'Neil', 'Russell', 'Spencer', 'Wesley', 'Grant'],
    last: ['Abbott', 'Barlow', 'Bennett', 'Bishop', 'Bradford', 'Brennan', 'Carver', 'Chandler', 'Collier', 'Conway',
      'Crawford', 'Dalton', 'Dawson', 'Doyle', 'Ellison', 'Emerson', 'Fletcher', 'Gallagher', 'Garrison', 'Hadley',
      'Harrington', 'Hayes', 'Holloway', 'Hutchins', 'Kendall', 'Kessler', 'Lambert', 'Langford', 'Lockwood', 'Nolan',
      'Mercer', 'McAllister', 'McCarthy', 'Monroe', 'Prescott', 'Redmond', 'Sawyer', 'Sheridan', 'Sinclair', 'Vance',
      'Stafford', 'Sutherland', 'Thornton', 'Underwood', 'Whitaker', 'Winslow', 'Yates', 'Brooks', 'Harper', 'Reed',
      'Wells', 'Porter', 'Hughes', 'Price', 'Foster', 'Ward', 'Morgan', 'Bell', 'Murphy', 'Cooper', 'Turner', 'Bryce',
      'Parker', 'Collins', 'Stewart', 'Carter', 'Mitchell', 'Donovan', 'Fitzgerald', 'Gilbert', 'Holland', 'Keller',
      'Lindgren', 'Maddox', 'Norris', 'Osborne', 'Pratt', 'Quinn', 'Rowe', 'Shepherd', 'Tucker', 'Walsh', 'Whitman']
  },
  hispanic: {
    female: ['Adriana', 'Alejandra', 'Ana', 'Beatriz', 'Camila', 'Carmen', 'Claudia', 'Daniela', 'Elena', 'Gabriela',
      'Isabel', 'Lucia', 'Marisol', 'Mariana', 'Natalia', 'Paola', 'Patricia', 'Rocio', 'Rosa', 'Sofia', 'Valeria',
      'Veronica', 'Ximena', 'Lorena', 'Catalina', 'Pilar', 'Graciela', 'Monica', 'Andrea', 'Diana', 'Teresa'],
    male: ['Alejandro', 'Andres', 'Antonio', 'Carlos', 'Diego', 'Eduardo', 'Emilio', 'Fernando', 'Francisco', 'Jorge',
      'Gabriel', 'Guillermo', 'Hector', 'Ignacio', 'Javier', 'Jose', 'Juan', 'Luis', 'Manuel', 'Mateo', 'Miguel',
      'Oscar', 'Pablo', 'Rafael', 'Ramon', 'Ricardo', 'Roberto', 'Rodrigo', 'Santiago', 'Sergio', 'Tomas', 'Victor',
      'Arturo'],
    last: ['Acosta', 'Aguilar', 'Alvarado', 'Arellano', 'Avila', 'Barrera', 'Benitez', 'Cabrera', 'Calderon', 'Mejia',
      'Camacho', 'Castaneda', 'Castillo', 'Cervantes', 'Contreras', 'Cordova', 'Delgado', 'Escobar', 'Espinoza',
      'Estrada', 'Figueroa', 'Fuentes', 'Gallegos', 'Guerrero', 'Guzman', 'Ibarra', 'Lozano', 'Macias', 'Maldonado',
      'Medina', 'Mendoza', 'Miranda', 'Montoya', 'Navarro', 'Ochoa', 'Orozco', 'Pacheco', 'Padilla', 'Quintero',
      'Robles', 'Salazar', 'Sandoval', 'Serrano', 'Solis', 'Trujillo', 'Valdez', 'Vargas', 'Velasquez', 'Zamora',
      'Garcia', 'Lopez', 'Ramirez', 'Torres', 'Reyes', 'Morales', 'Herrera', 'Rios', 'Vega', 'Ortega', 'Romero',
      'Silva']
  },
  chinese: {
    female: ['Amy', 'Angela', 'Christine', 'Cindy', 'Grace', 'Helen', 'Irene', 'Jenny', 'Joyce', 'Lillian', 'Vivian',
      'Michelle', 'Wendy', 'Yvonne', 'Mei', 'Ling', 'Xiaoyan', 'Jing', 'Yan', 'Lan', 'Qing', 'Ying', 'Yue', 'Xin',
      'Shu', 'Fiona', 'Tiffany', 'Cecilia', 'Annie', 'Shirley', 'Rui', 'Wen'],
    male: ['Andrew', 'Brian', 'Eric', 'Frank', 'Henry', 'Jason', 'Kevin', 'Michael', 'Peter', 'Raymond', 'Steven',
      'Victor', 'Vincent', 'Wei', 'Jun', 'Hao', 'Lei', 'Ming', 'Bo', 'Jian', 'Yong', 'Zhen', 'Feng', 'Kai', 'Qiang',
      'Alan', 'Calvin', 'Edmund', 'Gordon', 'Leon', 'Xiang'],
    last: ['Chen', 'Wang', 'Zhang', 'Liu', 'Li', 'Huang', 'Yang', 'Zhao', 'Wu', 'Zhou', 'Xu', 'Sun', 'Ma', 'Zhu',
      'Hu', 'Guo', 'He', 'Lin', 'Luo', 'Gao', 'Zheng', 'Liang', 'Xie', 'Song', 'Tang', 'Han', 'Feng', 'Deng', 'Cao',
      'Peng', 'Zeng', 'Xiao', 'Tian', 'Dong', 'Pan', 'Yuan', 'Cai', 'Jiang', 'Yu', 'Du', 'Ye', 'Cheng', 'Su', 'Lu',
      'Ding', 'Shen', 'Yao', 'Fang', 'Jin', 'Chan', 'Wong', 'Leung', 'Cheung', 'Lam', 'Tsai', 'Hsu', 'Chiang', 'Kwan',
      'Fong']
  },
  korean: {
    female: ['Grace', 'Christine', 'Esther', 'Hannah', 'Jennifer', 'Julie', 'Sarah', 'Rachel', 'Stella', 'Joanne',
      'Jiyeon', 'Minji', 'Soojin', 'Hyejin', 'Eunji', 'Yuna', 'Seoyeon', 'Haeun', 'Jiwoo', 'Sunny', 'Irene', 'Erica'],
    male: ['Daniel', 'David', 'Joseph', 'Paul', 'Samuel', 'Steven', 'John', 'Andrew', 'Minjun', 'Jiho', 'Sungmin',
      'Jaewon', 'Hyunwoo', 'Donghyun', 'Seungho', 'Junseo', 'Eugene', 'Brian', 'Timothy', 'Justin'],
    last: ['Kim', 'Park', 'Lee', 'Choi', 'Jung', 'Kang', 'Cho', 'Yoon', 'Jang', 'Lim', 'Han', 'Oh', 'Seo', 'Shin',
      'Kwon', 'Hwang', 'Ahn', 'Song', 'Yoo', 'Hong', 'Jeon', 'Ko', 'Moon', 'Yang', 'Baek', 'Nam', 'Bae', 'Ryu',
      'Chung', 'Byun']
  },
  south_asian: {
    female: ['Aarti', 'Aditi', 'Anjali', 'Ananya', 'Deepa', 'Divya', 'Kavita', 'Lakshmi', 'Meera', 'Neha', 'Nisha',
      'Pooja', 'Priya', 'Radhika', 'Rekha', 'Sanjana', 'Shalini', 'Shreya', 'Sunita', 'Swati', 'Tanvi', 'Uma', 'Sana',
      'Vidya', 'Ayesha', 'Farah', 'Rupa', 'Gita'],
    male: ['Aditya', 'Ajay', 'Amit', 'Anand', 'Arjun', 'Ashok', 'Deepak', 'Gaurav', 'Harish', 'Karan', 'Kiran',
      'Manish', 'Nikhil', 'Pranav', 'Rahul', 'Rajesh', 'Ravi', 'Rohan', 'Sameer', 'Sanjay', 'Sunil', 'Varun', 'Vivek',
      'Vikram', 'Imran', 'Faisal', 'Naveen', 'Suresh'],
    last: ['Agarwal', 'Bhatt', 'Bose', 'Chopra', 'Desai', 'Gupta', 'Iyer', 'Jain', 'Joshi', 'Kapoor', 'Khanna', 'Rao',
      'Krishnan', 'Kulkarni', 'Malhotra', 'Mehta', 'Menon', 'Mishra', 'Nair', 'Patel', 'Reddy', 'Sharma', 'Shah',
      'Singh', 'Srinivasan', 'Trivedi', 'Verma', 'Chaudhry', 'Qureshi', 'Siddiqui', 'Khan', 'Mirza', 'Banerjee',
      'Mukherjee', 'Pillai', 'Sethi', 'Arora', 'Bhatia', 'Ghosh', 'Kumar']
  },
  persian: {
    female: ['Leila', 'Roya', 'Nazanin', 'Parisa', 'Mitra', 'Ladan', 'Mina', 'Sara', 'Yasmin', 'Golnaz', 'Niloufar',
      'Bahar', 'Donya', 'Sepideh', 'Mahsa', 'Shabnam', 'Elham', 'Neda', 'Atoosa', 'Mojgan'],
    male: ['Arash', 'Babak', 'Behrouz', 'Cyrus', 'Darius', 'Farhad', 'Kamran', 'Kian', 'Kourosh', 'Mehdi', 'Navid',
      'Payam', 'Ramin', 'Reza', 'Shahram', 'Siamak', 'Omid', 'Pejman', 'Saman', 'Arman', 'Bijan', 'Nima'],
    last: ['Ahmadi', 'Amini', 'Azizi', 'Bagheri', 'Ebrahimi', 'Farahani', 'Ghorbani', 'Hashemi', 'Hosseini', 'Jafari',
      'Kazemi', 'Karimi', 'Mahmoudi', 'Mirzaei', 'Moradi', 'Mousavi', 'Najafi', 'Nazari', 'Rahimi', 'Rezaei',
      'Sadeghi', 'Salehi', 'Shahidi', 'Tehrani', 'Yazdani', 'Shirazi', 'Kashani', 'Razavi', 'Javadi', 'Soltani']
  },
  jewish: {
    female: ['Ariella', 'Dalia', 'Hadas', 'Leora', 'Maya', 'Miriam', 'Naomi', 'Noa', 'Orly', 'Rina', 'Talia', 'Tova',
      'Yael', 'Eliana', 'Hannah', 'Rachel', 'Deborah', 'Ilana', 'Rivka', 'Sharon'],
    male: ['Ari', 'Avi', 'Eitan', 'Eli', 'Gideon', 'Ilan', 'Noam', 'Oren', 'Yoni', 'Zev', 'Asher', 'Jacob', 'Joshua',
      'Aaron', 'Jonah', 'Micah', 'Daniel', 'Ethan', 'Gabriel', 'Nathaniel', 'Lior'],
    last: ['Abramson', 'Adler', 'Bergman', 'Blum', 'Cohen', 'Eisen', 'Feldman', 'Friedman', 'Gold', 'Goldberg',
      'Greenberg', 'Katz', 'Klein', 'Kaplan', 'Levi', 'Levin', 'Mizrahi', 'Peretz', 'Rosen', 'Rosenberg', 'Roth',
      'Schwartz', 'Segal', 'Shapiro', 'Stern', 'Weiss', 'Amar', 'Dahan', 'Horowitz', 'Lerner', 'Mandel', 'Sherman']
  },
  filipino: {
    female: ['Maricel', 'Kristine', 'Rowena', 'Jocelyn', 'Liza', 'Angelica', 'Joanna', 'Carmela', 'Rhea', 'Charisse',
      'Jasmine', 'Lovely', 'Marjorie', 'Analyn'],
    male: ['Rodel', 'Jerome', 'Paolo', 'Ramon', 'Reynaldo', 'Carlo', 'Ronaldo', 'Arnel', 'Marvin', 'Joel', 'Noel',
      'Ferdinand', 'Rommel'],
    last: ['Bautista', 'Cruz', 'Dizon', 'Domingo', 'Gonzales', 'Manalo', 'Pascual', 'Ramos', 'Santos', 'Soriano',
      'Tolentino', 'Villanueva', 'Aquino', 'Castro', 'Salvador', 'Agustin', 'Ocampo', 'Mercado', 'Panganiban',
      'Valencia']
  },
  vietnamese: {
    female: ['Anh', 'Hoa', 'Huong', 'Linh', 'Mai', 'Ngoc', 'Phuong', 'Thao', 'Trang', 'Vy', 'Hanh', 'Tam', 'Diem'],
    male: ['Bao', 'Duc', 'Hieu', 'Hung', 'Khanh', 'Long', 'Minh', 'Nam', 'Phuc', 'Quang', 'Thanh', 'Tuan', 'Vinh',
      'Khoa'],
    last: ['Nguyen', 'Tran', 'Le', 'Pham', 'Hoang', 'Huynh', 'Phan', 'Vu', 'Vo', 'Dang', 'Bui', 'Do', 'Ngo', 'Duong',
      'Truong', 'Dinh']
  },
  japanese: {
    female: ['Aiko', 'Akiko', 'Ayumi', 'Emi', 'Haruka', 'Keiko', 'Kumiko', 'Mariko', 'Megumi', 'Sachiko', 'Yuki',
      'Yumi', 'Kana', 'Erika', 'Naomi', 'Lisa', 'Karen'],
    male: ['Akira', 'Daisuke', 'Hiroshi', 'Kenji', 'Kenta', 'Koji', 'Makoto', 'Satoshi', 'Takashi', 'Yuji', 'Ryo',
      'Kazuo', 'Ken', 'Jon', 'Scott'],
    last: ['Abe', 'Fujita', 'Hayashi', 'Inoue', 'Ishikawa', 'Ito', 'Kato', 'Kimura', 'Kobayashi', 'Matsumoto', 'Mori',
      'Morita', 'Nakamura', 'Nakano', 'Ogawa', 'Okada', 'Saito', 'Sakamoto', 'Sasaki', 'Shimizu', 'Suzuki', 'Tanaka',
      'Takahashi', 'Watanabe', 'Yamada', 'Yamamoto', 'Yoshida', 'Hirano', 'Murakami', 'Okamoto', 'Uchida',
      'Nishimura']
  },
  armenian: {
    female: ['Anahit', 'Ani', 'Arpi', 'Lilit', 'Lusine', 'Mane', 'Narine', 'Nairi', 'Shushan', 'Talin', 'Tamar',
      'Sona', 'Armine', 'Anna', 'Hasmik'],
    male: ['Aram', 'Ara', 'Armen', 'Davit', 'Garo', 'Hagop', 'Levon', 'Narek', 'Raffi', 'Sarkis', 'Vahe', 'Vartan',
      'Tigran', 'Hovik', 'Gevorg'],
    last: ['Abrahamian', 'Avetisyan', 'Babayan', 'Danielyan', 'Gasparyan', 'Ghazaryan', 'Grigoryan', 'Harutyunyan',
      'Hovsepian', 'Kazarian', 'Khachatryan', 'Manukyan', 'Martirosyan', 'Mkrtchyan', 'Nazarian', 'Petrosyan',
      'Sargsyan', 'Simonian', 'Tashjian', 'Vardanyan', 'Zakarian', 'Melkonian', 'Karapetyan', 'Aslanian']
  },
  russian: {
    female: ['Alina', 'Anastasia', 'Daria', 'Ekaterina', 'Elena', 'Irina', 'Larisa', 'Marina', 'Natasha', 'Olga',
      'Polina', 'Svetlana', 'Tatiana', 'Yulia', 'Galina', 'Oksana', 'Vera', 'Inna'],
    male: ['Alexei', 'Andrei', 'Boris', 'Dmitri', 'Igor', 'Ivan', 'Konstantin', 'Maxim', 'Mikhail', 'Nikolai', 'Oleg',
      'Pavel', 'Sergei', 'Viktor', 'Yuri', 'Vadim', 'Roman', 'Anton', 'Leonid'],
    last: ['Belov', 'Ivanov', 'Kozlov', 'Kuznetsov', 'Morozov', 'Novikov', 'Orlov', 'Pavlov', 'Petrov', 'Popov',
      'Smirnov', 'Sokolov', 'Volkov', 'Zaitsev', 'Lebedev', 'Fedorov', 'Kovalenko', 'Shevchenko', 'Bondarenko',
      'Tkachenko', 'Levchenko', 'Rabinovich', 'Kaminsky', 'Polyakov', 'Gusev', 'Melnik']
  },
  black: {
    female: ['Aisha', 'Alicia', 'Brianna', 'Danielle', 'Imani', 'Jasmine', 'Kiara', 'Monique', 'Nia', 'Simone',
      'Tiana', 'Kendra', 'Renee', 'Tamara', 'Crystal', 'Ayana', 'Candace', 'Erica', 'Jada', 'Keisha'],
    male: ['Andre', 'Brandon', 'Cedric', 'Darnell', 'Derrick', 'Dwayne', 'Jamal', 'Jerome', 'Malcolm', 'Marcus',
      'Terrence', 'Xavier', 'Isaiah', 'Elijah', 'Darius', 'Corey', 'Reginald', 'Kenneth', 'Lamar', 'Wendell'],
    last: ['Banks', 'Coleman', 'Dixon', 'Ellis', 'Franklin', 'Gaines', 'Graham', 'Hampton', 'Hawkins', 'Holmes',
      'Jackson', 'Jefferson', 'Lawson', 'Mack', 'McDaniel', 'Owens', 'Pierce', 'Robinson', 'Simmons', 'Tate', 'Grant',
      'Washington', 'Wilkins', 'Wright', 'Bryant', 'Freeman', 'Hines', 'Jenkins', 'Moore', 'Sims']
  },
  west_african: {
    female: ['Adaeze', 'Amara', 'Chidinma', 'Folake', 'Funmi', 'Ifeoma', 'Ngozi', 'Nkechi', 'Temitope', 'Yetunde',
      'Adaora', 'Kemi'],
    male: ['Adebayo', 'Chinedu', 'Emeka', 'Femi', 'Ikenna', 'Kelechi', 'Obinna', 'Olumide', 'Tunde', 'Uche', 'Segun',
      'Kwame'],
    last: ['Adeyemi', 'Afolabi', 'Eze', 'Nwosu', 'Obi', 'Okafor', 'Okeke', 'Okonkwo', 'Oladipo', 'Olawale', 'Balogun',
      'Ogunleye', 'Adeleke', 'Chukwu', 'Mensah', 'Asante']
  },
  arab: {
    female: ['Amira', 'Dina', 'Hala', 'Layla', 'Lina', 'Mariam', 'Nadia', 'Noor', 'Rania', 'Reem', 'Salma', 'Hiba',
      'Rana', 'Maha'],
    male: ['Ahmad', 'Ali', 'Bassam', 'Fadi', 'Hassan', 'Karim', 'Khalid', 'Nabil', 'Omar', 'Rami', 'Samir', 'Tarek',
      'Yousef', 'Ziad', 'Ibrahim', 'George'],
    last: ['Abboud', 'Antoun', 'Bishara', 'Darwish', 'Haddad', 'Hakim', 'Issa', 'Khalil', 'Khoury', 'Mansour', 'Saab',
      'Nassar', 'Rahal', 'Saleh', 'Shammas', 'Tannous', 'Awad', 'Farah', 'Habib', 'Jaber', 'Najjar', 'Sabbagh']
  },
  mediterranean: {
    female: ['Alessandra', 'Chiara', 'Francesca', 'Giulia', 'Sophia', 'Eleni', 'Katerina', 'Despina', 'Juliette',
      'Camille', 'Ines', 'Luisa', 'Marta', 'Gabrielle', 'Nathalie'],
    male: ['Alessandro', 'Giovanni', 'Luca', 'Marco', 'Matteo', 'Nicola', 'Stefano', 'Dimitri', 'Nikos', 'Christos',
      'Yannis', 'Theo', 'Julien', 'Mathieu', 'Tiago', 'Luc', 'Paulo'],
    last: ['Bianchi', 'Colombo', 'DeLuca', 'Esposito', 'Ferrari', 'Gallo', 'Greco', 'Marino', 'Moretti', 'Ricci',
      'Romano', 'Rossi', 'Russo', 'Conti', 'Lombardi', 'Papadopoulos', 'Georgiou', 'Nikolaidis', 'Karras', 'Andreou',
      'Dubois', 'Moreau', 'Laurent', 'Girard', 'Fontaine', 'Pereira', 'Ferreira', 'Almeida', 'Carvalho', 'Oliveira']
  },
  ethiopian: {
    female: ['Hana', 'Meron', 'Selam', 'Tigist', 'Liya', 'Saba', 'Rahel'],
    male: ['Dawit', 'Yonas', 'Abel', 'Samuel', 'Tewodros', 'Bereket', 'Henok'],
    last: ['Alemu', 'Bekele', 'Desta', 'Haile', 'Kebede', 'Tadesse', 'Tesfaye', 'Girma', 'Mekonnen', 'Assefa']
  }
};

// Origin weights by Westside area (our own estimate of a plausible clinician mix; not a census figure).
const AREA_OF_ZIP = {
  '90024': 'westwood', '90025': 'westwood', '90095': 'westwood', '90073': 'westwood',
  '90034': 'palms', '90232': 'palms', '90230': 'palms', '90066': 'palms', '90064': 'palms', '90094': 'palms', '90056': 'palms',
  '90210': 'beverly', '90211': 'beverly', '90212': 'beverly', '90035': 'beverly', '90048': 'beverly', '90036': 'beverly', '90067': 'beverly',
  '90401': 'coast', '90402': 'coast', '90403': 'coast', '90404': 'coast', '90405': 'coast', '90291': 'coast', '90292': 'coast',
  '90019': 'midcity', '90016': 'midcity', '90008': 'midcity'
};
const ORIGIN_WEIGHTS = {
  westwood: {anglo: 24, chinese: 14, korean: 9, south_asian: 10, persian: 12, japanese: 5, jewish: 7, hispanic: 7,
    vietnamese: 3, filipino: 2, russian: 2, black: 2, arab: 2, mediterranean: 2, armenian: 1, west_african: 1},
  palms: {anglo: 22, hispanic: 15, chinese: 11, korean: 8, south_asian: 9, filipino: 5, japanese: 5, black: 6, persian: 5,
    jewish: 5, vietnamese: 3, west_african: 2, mediterranean: 2, arab: 1, russian: 1},
  beverly: {persian: 16, jewish: 16, anglo: 22, russian: 6, armenian: 5, korean: 6, chinese: 6, south_asian: 7,
    hispanic: 6, arab: 3, mediterranean: 3, black: 2, ethiopian: 1, filipino: 1},
  coast: {anglo: 30, hispanic: 11, jewish: 8, mediterranean: 6, chinese: 7, korean: 5, south_asian: 8, persian: 5,
    japanese: 4, russian: 4, black: 4, vietnamese: 2, filipino: 2, arab: 2, west_african: 1},
  midcity: {black: 18, hispanic: 20, korean: 12, anglo: 14, filipino: 6, west_african: 6, ethiopian: 3, chinese: 5,
    south_asian: 5, jewish: 3, persian: 2, vietnamese: 3, japanese: 2, arab: 1}
};

// Languages a provider of each origin may speak besides English: [language, probability]. Area boosts below.
const ORIGIN_LANGUAGES = {
  anglo: [['Spanish', 0.16], ['French', 0.04], ['German', 0.02]],
  hispanic: [['Spanish', 0.9], ['Portuguese', 0.03]],
  chinese: [['Mandarin', 0.62], ['Cantonese', 0.24]],
  korean: [['Korean', 0.75]],
  south_asian: [['Hindi', 0.55], ['Gujarati', 0.12], ['Punjabi', 0.1], ['Urdu', 0.12], ['Tamil', 0.08]],
  persian: [['Farsi', 0.88]],
  jewish: [['Hebrew', 0.35], ['Russian', 0.05]],
  filipino: [['Tagalog', 0.62]],
  vietnamese: [['Vietnamese', 0.78]],
  japanese: [['Japanese', 0.45]],
  // The armenian language name is left out: the leak check reads it as a rare real surname (an exemption in tools/leak-check.cjs was asked for).
  armenian: [['Russian', 0.15]],
  russian: [['Russian', 0.85], ['Ukrainian', 0.1]],
  black: [['Spanish', 0.08], ['French', 0.03]],
  west_african: [['Yoruba', 0.2], ['Igbo', 0.15], ['French', 0.06]],
  arab: [['Arabic', 0.78], ['French', 0.12]],
  mediterranean: [['Italian', 0.35], ['Greek', 0.25], ['French', 0.25], ['Portuguese', 0.2]],
  ethiopian: [['Amharic', 0.8]]
};
// Extra chance of Spanish by area (Spanish is the Westside's most common second language).
const AREA_SPANISH = {westwood: 0.05, palms: 0.12, beverly: 0.04, coast: 0.08, midcity: 0.18};

// Female forms of Slavic surnames.
function femaleSurname(origin, last) {
  if (origin !== 'russian') return last;
  if (/(ov|ev|in)$/.test(last)) return last + 'a';
  if (/sky$/.test(last)) return last.replace(/sky$/, 'skaya');
  return last;
}

// Household names are fixed by fixtures/binding.json: the Lin family.
// Well-known people's names (actors, athletes, public figures) that an invented provider name must not equal. Kept
// as FNV-1a 32-bit hashes of the lowercased "first last" (common.cjs fnv1a32): several are also real clinicians'
// names, and this file must pass tools/leak-check.cjs like every committed file.
const FAMOUS = new Set([711721683, 1127307979, 2675413514, 1354086683, 1234242693, 1961338484, 423248003, 2592853016,
  3844947608, 3039118864, 567241914, 3518631299, 2904874586, 2712710552, 204626861, 3543308525, 112270438, 1998408711,
  2272509269, 3873594798, 3352886729]);

module.exports = {POOLS, AREA_OF_ZIP, ORIGIN_WEIGHTS, ORIGIN_LANGUAGES, AREA_SPANISH, femaleSurname, FAMOUS};
