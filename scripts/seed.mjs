// Sample data for development: a made-up salon and a made-up independent professional. Never run it on the live database.
import postgres from 'postgres';
if (process.env.NODE_ENV === 'production' && process.env.DEMO !== '1') throw new Error('The sample data is not for the live app.');
const sql = postgres(process.env.DATABASE_URL, { max: 1 });
if ((await sql`select 1 from business limit 1`).length) { console.log('There is already data here, nothing added.'); process.exit(0); }
const S = [['Haircut and fade','Cuts',60,45,''],['Beard trim','Cuts',30,30,''],['Child’s haircut','Cuts',40,30,'Up to age 12'],
  ['Box braids','Braids and locs',350,240,'Extensions not included'],['Cornrows','Braids and locs',120,90,'Extensions not included'],['Loc retwist','Braids and locs',180,120,''],
  ['Wash and blow-dry','Wash and care',90,60,''],['Deep treatment','Wash and care',150,75,'']];
await sql.begin(async tx => {
  const business = async b => (await tx`insert into business ${tx(b)} returning id`)[0].id;
  const service = async (business_id, i, position) => { const [name, category, price, minutes, note] = S[i];
    return (await tx`insert into service ${tx({ business_id, name, category, price, minutes, note, position })} returning id`)[0].id; };
  const staff = async (p, does) => { const id = (await tx`insert into staff ${tx(p)} returning id`)[0].id;
    for (const service_id of does) await tx`insert into staff_service ${tx({ staff_id: id, service_id })}`; return id; };
  const day = [540, 1140], late = [540, 1200];
  const salon = await business({ slug: 'tress-and-taper', kind: 'salon', name: 'Tress & Taper', area: 'Osu, Accra', address: '12 Sample Street, Osu, Accra', phone: '+233305550100', photo: '/images/salon.jpg',
    hours: tx.json([[720, 1080], day, day, day, late, late, [480, 1200]]) });
  const v = []; for (let i = 0; i < S.length; i++) v.push(await service(salon, i, i));
  const people = [['Abena','Braids and cornrows',[3,4,6],[0,2,3,4,5,6],540,1140,'+233245550110'],['Kwame','Cuts and beards',[0,1,2],[0,1,2,3,5,6],480,1200,'+233245550111'],
    ['Efua','Wash, care and cornrows',[6,7,4],[1,2,3,4,5,6],540,1080,'+233245550112'],['Yaw','Locs and cuts',[5,0,1],[0,1,3,4,5,6],600,1200,'+233245550113']];
  for (const [position, [name, job, does, days, from_min, to_min, phone]] of people.entries()) {
    const id = await staff({ business_id: salon, name, job, days, from_min, to_min, position, photo: `/images/${name.toLowerCase()}.jpg` }, does.map(i => v[i]));
    await tx`insert into member ${tx({ phone, name, role: 'staff', business_id: salon, staff_id: id })}`;
  }
  await tx`insert into member ${tx({ phone: '+233305550100', name: 'Salon owner', role: 'owner', business_id: salon })}`;
  const solo = await business({ slug: 'braids-by-adwoa', kind: 'solo', name: 'Braids by Adwoa', area: 'Labone, Accra', address: '4 Example Close, Labone', phone: '+233555550142', photo: '/images/adwoa.jpg',
    hours: tx.json([null, day, day, day, day, day, day]), works_at: 'both', travel_gap: 30, travel_fee: 30, travel_areas: 'Osu, Labone or Cantonments', about: 'Adwoa works alone and takes one client at a time.', checked_at: new Date() });
  const w = []; for (const [n, i] of [3, 4, 6].entries()) w.push(await service(solo, i, n));
  const adwoa = await staff({ business_id: solo, name: 'Adwoa', job: 'Independent professional', days: [0,1,2,3,4,5,6], from_min: 0, to_min: 1440, photo: '/images/adwoa.jpg' }, w);
  await tx`insert into member ${tx({ phone: '+233555550142', name: 'Adwoa', role: 'owner', business_id: solo, staff_id: adwoa })}`;
  await tx`insert into member ${tx({ phone: '+233205550199', name: 'Admin', role: 'admin' })}`;
  if (process.env.DEMO === '1') { // a few visits, so the calendars aren't empty
    const today = Math.floor(Date.now() / 864e5), next = (days, n) => { let d = today; for (;;) { d++; if (days.includes((d + 4) % 7) && !--n) return d; } };
    let count = 0;
    const ids = Object.fromEntries((await tx`select name, id, business_id, days from staff`).map(r => [r.name, r]));
    for (const [who, i, n, min, client, address] of [['Abena', 3, 1, 780, 'Akosua'], ['Abena', 4, 2, 600, 'Naa'], ['Kwame', 0, 1, 780, 'Kojo'], ['Kwame', 1, 1, 870, 'Yoofi'], ['Efua', 6, 1, 660, 'Adjoa'], ['Yaw', 5, 1, 720, 'Kofi'], ['Adwoa', 4, 1, 600, 'Esi', '7 Example Road, Cantonments'], ['Adwoa', 6, 1, 840, 'Efe']]) {
      const p = ids[who], d = next(who === 'Adwoa' ? [1, 2, 3, 4, 5, 6] : p.days, n), start = new Date((d * 1440 + min) * 6e4);
      await tx`insert into booking ${tx({ token: crypto.randomUUID(), business_id: p.business_id, staff_id: p.id, service_name: S[i][0], price: S[i][2] + (address ? 30 : 0), minutes: S[i][3], starts_at: start, ends_at: new Date(+start + S[i][3] * 6e4), travels: !!address, address: address ?? '', client_name: client, client_phone: `+2332455502${10 + count++}` })}`;
    }
  }
});
await sql.end();
console.log('Sample data added.');
