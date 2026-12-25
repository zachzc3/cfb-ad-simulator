export interface ConferenceOpponent {
  name: string;
  mascot: string;
  baseRating: number;
}

export const CONF_OPPONENTS: Record<string, ConferenceOpponent[]> = {
  'pac-horizon': [
    { name: 'Willamette State', mascot: 'Loggers', baseRating: 70 },
    { name: 'Sierra Valley', mascot: 'Condors', baseRating: 66 },
    { name: 'Puget Sound Tech', mascot: 'Mariners', baseRating: 72 },
    { name: 'Desert Mesa', mascot: 'Scorpions', baseRating: 63 },
    { name: 'Columbia Basin', mascot: 'Rapids', baseRating: 68 },
    { name: 'Palouse State', mascot: 'Falcons', baseRating: 74 },
    { name: 'Red Rock U', mascot: 'Canyons', baseRating: 61 },
    { name: 'Bayshore State', mascot: 'Pelicans', baseRating: 65 },
  ],
  'great-lakes': [
    { name: 'Wolverine State', mascot: 'Badgers', baseRating: 89 },
    { name: 'Allegheny U', mascot: 'Ironmen', baseRating: 88 },
    { name: 'Prairie Tech', mascot: 'Cornhuskers', baseRating: 83 },
    { name: 'Northstar State', mascot: 'Lakers', baseRating: 86 },
    { name: 'Heartland State', mascot: 'Stallions', baseRating: 81 },
    { name: 'Erie Valley', mascot: 'Sentinels', baseRating: 79 },
    { name: 'Keystone A&M', mascot: 'Nittany', baseRating: 86 },
    { name: 'Lakefront U', mascot: 'Wildcats', baseRating: 84 },
  ],
  'southern-crown': [
    { name: 'Delta State', mascot: 'Gators', baseRating: 81 },
    { name: 'Peachtree U', mascot: 'Bulldogs', baseRating: 86 },
    { name: 'Cypress A&M', mascot: 'Tigers', baseRating: 83 },
    { name: 'Bluegrass State', mascot: 'Thoroughbreds', baseRating: 73 },
    { name: 'Riverbend U', mascot: 'Commodores', baseRating: 70 },
    { name: 'Piedmont Tech', mascot: 'Rebels', baseRating: 78 },
    { name: 'Lowcountry State', mascot: 'Gamecocks', baseRating: 75 },
    { name: 'Smoky Mountain', mascot: 'Vols', baseRating: 82 },
  ],
  'frontier-west': [
    { name: 'Bighorn State', mascot: 'Rams', baseRating: 58 },
    { name: 'Timberline U', mascot: 'Elk', baseRating: 53 },
    { name: 'Badlands Tech', mascot: 'Outlaws', baseRating: 49 },
    { name: 'Wasatch State', mascot: 'Pioneers', baseRating: 62 },
    { name: 'Cimarron A&M', mascot: 'Mustangs', baseRating: 56 },
    { name: 'Glacier Valley', mascot: 'Grizzlies', baseRating: 54 },
    { name: 'High Desert', mascot: 'Coyotes', baseRating: 50 },
    { name: 'Silver Spur', mascot: 'Broncos', baseRating: 60 },
  ],
};

/** Each playable school's rival, by school id. They always meet in the last week. */
export const RIVALS: Record<string, string> = {
  'cascadia-state': 'Willamette State',
  'palouse-state': 'Puget Sound Tech',
  'desert-mesa': 'Red Rock U',
  'empire-state-u': 'Wolverine State',
  'wolverine-state': 'Commonwealth Tech',
  'erie-valley': 'Lakefront U',
  'gulf-coastal': 'Delta State',
  'peachtree-u': 'Cypress A&M',
  'riverbend-u': 'Bluegrass State',
  'high-plains-u': 'Bighorn State',
  'wasatch-state': 'Timberline U',
  'badlands-tech': 'Glacier Valley',
};
