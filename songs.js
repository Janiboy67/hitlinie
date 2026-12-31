// Jahr|Interpret|Titel  (Jahr = Erstveröffentlichung). Eigene Songs einfach als Zeile ergänzen.
const WELT = `
1956|Elvis Presley|Hound Dog
1957|Elvis Presley|Jailhouse Rock
1958|Chuck Berry|Johnny B. Goode
1961|Ben E. King|Stand by Me
1963|Johnny Cash|Ring of Fire
1964|The Beatles|A Hard Day's Night
1964|Roy Orbison|Oh, Pretty Woman
1965|The Rolling Stones|(I Can't Get No) Satisfaction
1965|The Beatles|Yesterday
1966|Nancy Sinatra|These Boots Are Made for Walkin'
1966|The Beach Boys|Good Vibrations
1967|Aretha Franklin|Respect
1967|The Doors|Light My Fire
1967|Van Morrison|Brown Eyed Girl
1968|The Beatles|Hey Jude
1968|Steppenwolf|Born to Be Wild
1969|Creedence Clearwater Revival|Bad Moon Rising
1969|Neil Diamond|Sweet Caroline
1969|The Jackson 5|I Want You Back
1970|Simon & Garfunkel|Bridge Over Troubled Water
1970|The Beatles|Let It Be
1971|John Lennon|Imagine
1971|John Denver|Take Me Home, Country Roads
1971|Bill Withers|Ain't No Sunshine
1972|Stevie Wonder|Superstition
1973|Elton John|Goodbye Yellow Brick Road
1973|Bob Dylan|Knockin' on Heaven's Door
1974|ABBA|Waterloo
1974|Lynyrd Skynyrd|Sweet Home Alabama
1975|Queen|Bohemian Rhapsody
1976|ABBA|Dancing Queen
1976|Eagles|Hotel California
1977|Bee Gees|Stayin' Alive
1977|Queen|We Will Rock You
1978|Village People|Y.M.C.A.
1978|Gloria Gaynor|I Will Survive
1978|Boney M.|Rasputin
1979|Michael Jackson|Don't Stop 'Til You Get Enough
1979|AC/DC|Highway to Hell
1979|ABBA|Gimme! Gimme! Gimme! (A Man After Midnight)
1980|AC/DC|Back in Black
1980|Queen|Another One Bites the Dust
1981|Journey|Don't Stop Believin'
1981|Soft Cell|Tainted Love
1981|Kim Wilde|Kids in America
1982|Survivor|Eye of the Tiger
1982|Toto|Africa
1982|Michael Jackson|Billie Jean
1983|Eurythmics|Sweet Dreams (Are Made of This)
1983|Bonnie Tyler|Total Eclipse of the Heart
1983|Cyndi Lauper|Girls Just Want to Have Fun
1983|The Police|Every Breath You Take
1984|Wham!|Wake Me Up Before You Go-Go
1984|Bryan Adams|Summer of '69
1984|Prince|Purple Rain
1984|Alphaville|Forever Young
1985|a-ha|Take On Me
1985|Dire Straits|Money for Nothing
1984|Modern Talking|You're My Heart, You're My Soul
1986|Bon Jovi|Livin' on a Prayer
1986|Europe|The Final Countdown
1987|Rick Astley|Never Gonna Give You Up
1987|Whitney Houston|I Wanna Dance with Somebody (Who Loves Me)
1987|Guns N' Roses|Sweet Child O' Mine
1988|Tracy Chapman|Fast Car
1988|Bobby McFerrin|Don't Worry Be Happy
1989|Madonna|Like a Prayer
1989|Roxette|The Look
1990|MC Hammer|U Can't Touch This
1990|Vanilla Ice|Ice Ice Baby
1990|Scorpions|Wind of Change
1991|Nirvana|Smells Like Teen Spirit
1991|R.E.M.|Losing My Religion
1991|Metallica|Nothing Else Matters
1992|Whitney Houston|I Will Always Love You
1992|Dr. Alban|It's My Life
1992|SNAP!|Rhythm Is a Dancer
1993|Haddaway|What Is Love
1993|4 Non Blondes|What's Up?
1993|Ace of Base|The Sign
1994|The Cranberries|Zombie
1994|Mariah Carey|All I Want for Christmas Is You
1995|Coolio|Gangsta's Paradise
1995|Oasis|Wonderwall
1996|Spice Girls|Wannabe
1996|Backstreet Boys|Quit Playing Games (With My Heart)
1996|Robert Miles|One and One
1997|Aqua|Barbie Girl
1997|Natalie Imbruglia|Torn
1997|Hanson|MMMBop
1997|Celine Dion|My Heart Will Go On
1998|Britney Spears|...Baby One More Time
1998|Cher|Believe
1998|Aerosmith|I Don't Want to Miss a Thing
1998|Eiffel 65|Blue (Da Ba Dee)
1999|Backstreet Boys|I Want It That Way
1999|Lou Bega|Mambo No. 5
1999|Red Hot Chili Peppers|Californication
2000|*NSYNC|Bye Bye Bye
2000|Eminem|Stan
2000|Coldplay|Yellow
2000|Linkin Park|In the End
2001|Shakira|Whenever, Wherever
2001|Kylie Minogue|Can't Get You Out of My Head
2002|Eminem|Lose Yourself
2002|Las Ketchup|The Ketchup Song (Asereje)
2002|Avril Lavigne|Complicated
2003|Beyoncé|Crazy in Love
2003|OutKast|Hey Ya!
2003|The White Stripes|Seven Nation Army
2003|Evanescence|Bring Me to Life
2004|Green Day|Boulevard of Broken Dreams
2004|Usher|Yeah!
2005|Gorillaz|Feel Good Inc.
2006|Gnarls Barkley|Crazy
2006|Shakira|Hips Don't Lie
2006|Amy Winehouse|Rehab
2007|Rihanna|Umbrella
2007|Timbaland|The Way I Are
2008|Coldplay|Viva La Vida
2008|Lady Gaga|Poker Face
2008|Katy Perry|I Kissed a Girl
2008|Kings of Leon|Sex on Fire
2009|The Black Eyed Peas|I Gotta Feeling
2009|Kesha|TiK ToK
2009|Jay-Z|Empire State of Mind
2010|Adele|Rolling in the Deep
2010|Bruno Mars|Grenade
2010|Shakira|Waka Waka (This Time for Africa)
2010|Katy Perry|Firework
2011|LMFAO|Party Rock Anthem
2011|Gotye|Somebody That I Used to Know
2011|Avicii|Levels
2011|Carly Rae Jepsen|Call Me Maybe
2012|PSY|Gangnam Style
2012|Macklemore & Ryan Lewis|Thrift Shop
2012|Imagine Dragons|Radioactive
2013|Avicii|Wake Me Up
2013|Pharrell Williams|Happy
2013|Daft Punk|Get Lucky
2013|Miley Cyrus|Wrecking Ball
2014|Mark Ronson|Uptown Funk
2014|Taylor Swift|Shake It Off
2014|Ed Sheeran|Thinking Out Loud
2015|Adele|Hello
2015|Justin Bieber|Sorry
2015|Major Lazer|Lean On
2016|The Chainsmokers|Closer
2016|Justin Timberlake|CAN'T STOP THE FEELING!
2017|Ed Sheeran|Shape of You
2017|Luis Fonsi|Despacito
2017|Camila Cabello|Havana
2018|Lady Gaga|Shallow
2018|Ariana Grande|thank u, next
2019|Billie Eilish|bad guy
2019|The Weeknd|Blinding Lights
2019|Tones And I|Dance Monkey
2020|Dua Lipa|Levitating
2019|Harry Styles|Watermelon Sugar
2020|BTS|Dynamite
2021|Olivia Rodrigo|good 4 u
2021|Elton John|Cold Heart
2022|Harry Styles|As It Was
2022|Taylor Swift|Anti-Hero
2022|Rema|Calm Down
2023|Miley Cyrus|Flowers
2023|Billie Eilish|What Was I Made For?
2023|Dua Lipa|Dance The Night
2024|Sabrina Carpenter|Espresso
2024|Billie Eilish|BIRDS OF A FEATHER
2024|Benson Boone|Beautiful Things
2024|ROSÉ|APT.
`;
const DEUTSCH = `
1974|Udo Jürgens|Griechischer Wein
1976|Jürgen Drews|Ein Bett im Kornfeld
1977|Udo Jürgens|Mit 66 Jahren
1978|Marius Müller-Westernhagen|Mit Pfefferminz bin ich dein Prinz
1981|Spider Murphy Gang|Skandal im Sperrbezirk
1982|Trio|Da Da Da
1982|Hubert Kah|Sternenhimmel
1982|Nicole|Ein bißchen Frieden
1983|Nena|99 Luftballons
1984|Herbert Grönemeyer|Männer
1984|Nena|Irgendwie, irgendwo, irgendwann
1985|Falco|Rock Me Amadeus
1985|Klaus Lage|Faust auf Faust
1988|Die Toten Hosen|Hier kommt Alex
1990|Matthias Reim|Verdammt, ich lieb' dich
1992|Die Fantastischen Vier|Die da!?!
1993|Die Ärzte|Schrei nach Liebe
1993|Die Prinzen|Alles nur geklaut
1997|Rammstein|Engel
1997|Tic Tac Toe|Warum?
1998|Die Ärzte|Männer sind Schweine
1998|Oli. P|Flugzeuge im Bauch
2001|Rammstein|Sonne
2002|Herbert Grönemeyer|Mensch
2004|Juli|Perfekte Welle
2004|Silbermond|Symphonie
2004|Annett Louisan|Das Spiel
2005|Tokio Hotel|Durch den Monsun
2006|Sportfreunde Stiller|'54, '74, '90, 2006
2008|Peter Fox|Haus am See
2008|Peter Fox|Alles neu
2010|Unheilig|Geboren um zu leben
2011|Tim Bendzko|Nur noch kurz die Welt retten
2012|Die Toten Hosen|Tage wie diese
2012|Cro|Easy
2013|Helene Fischer|Atemlos durch die Nacht
2014|Mark Forster|Au revoir
2014|Andreas Bourani|Auf uns
2015|Namika|Lieblingsmensch
2016|Max Giesinger|80 Millionen
2018|Namika|Je ne parle pas français
2019|Apache 207|Roller
2022|DJ Robin & Schürze|Layla
2023|Udo Lindenberg|Komet
`;
const parse = (t, pack) => t.trim().split('\n').map(l => {
  const [year, artist, title] = l.split('|');
  return { id: artist + '|' + title, year: +year, artist, title, pack };
});
const SONGS = [...parse(WELT, 'welt'), ...parse(DEUTSCH, 'de')];
if (typeof module !== 'undefined') module.exports = { SONGS };
