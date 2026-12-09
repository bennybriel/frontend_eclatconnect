# Ogbomoso areas: proposed corrections (9 December)

**For the ECLAT CONNECT team to approve.** Nothing on the live area list changes until you approve it.
Once approved, an admin applies it in **Admin > Categories and locations**. The server parts are at the end.

How this was checked:
- the app's live area list, read on 9 December;
- the area and address saved on every live shop and listing;
- OpenStreetMap, the public map behind many map apps. It confirms some Ogbomoso places, but has no names for many neighbourhoods everyone knows (Under G, Adenike, Owode, Oja Igbo and more). **Those need a local person to confirm.**

---

## 1. Why customers saw the wrong place (now fixed in the app)

| Cause | Example on the live site | Fixed |
|---|---|---|
| Three forms filled in "Under G, Ogbomoso" as the address whatever area was chosen; adding a product in the dashboard never changed it. | NIYOT STORE is in **Isale General**, but its 3 products said "Under G, Ogbomoso". | Yes: the address now follows the chosen area, unless the owner typed a real address. |
| The server saves "Under G / LAUTECH, Ogbomoso" for shops that give no address. | **inijulius** is in Takie Square, but its page said "Under G / LAUTECH". | Shown correctly now: the chosen area wins over that default. **Server fix still needed (§4).** |
| The area list has the same area twice, and shops are saved under either copy. | Filtering by "Isale General" missed shops saved under "General Hospital Area". | Yes: one entry per area everywhere, and both copies count. |
| Area pickers showed the area list's landmark, which is often doubtful, and one form copied it into the shop's own landmark. | "Adenike: Opposite LAUTECH Secondary Gate" and "Adenike: Around Bovas & First Gate" at the same time. | Pickers now show the area name only, and nothing is copied. |

New: every shop page, listing page and item pop-up has **See on map**. It opens Google Maps at the shop's own landmark and area, and opens the Maps app on phones.

---

## 2. The current list (16 entries) and what to do with each

| # | Area today | Landmark today | Proposal |
|---|---|---|---|
| 1 | Under G | Near LAUTECH Main Gate & Student Hostels | **Keep.** Landmark "LAUTECH main gate" (please confirm). |
| 2 | Under G | Near LAUTECH Main Gate & Zenith Bank | **Merge into 1** (same area). |
| 3 | Adenike | Opposite LAUTECH Secondary Gate | **Keep.** Pick one landmark: this or #4 (please confirm which is right). |
| 4 | Adenike | Around Bovas & First Gate Axis | **Merge into 3.** Note: the only Bovas station on the map is on Ogbomoso–Oyo Road near Takie, not near LAUTECH. Please check. |
| 5 | LAUTECH Campus | Senate Building, Faculties & Lecture Theatres | **Keep.** |
| 6 | LAUTECH Campus / College | Within University Campus & Medical Complex | **Merge into 5.** |
| 7 | Isale General | Along General Hospital corridor | **Keep.** |
| 8 | General Hospital Area | Isale General & State Hospital Zone | **Merge into 7** (same place). |
| 9 | Aroje | Near LAUTECH Teaching Hospital | **Check.** On the map, LAUTECH Teaching Hospital and the medical college sit by **Soun Stadium**, on Ogbomoso–Ilorin Road. If Aroje is not there, change the landmark. |
| 10 | Aroje | Old Ilorin Road Commercial District | **Merge into 9.** |
| 11 | Stadium Road | Near Soun Stadium & Commercial Axis | **Keep.** Confirmed on the map. |
| 12 | Takie Square | Ogbomoso Central Roundabout / Commercial Center | **Keep.** Confirmed: Takie garage on Ogbomoso–Ikoyi Road. |
| 13 | Randa | Central commercial hub near Apake | **Keep.** On the map, Randa Road runs by the Nigerian Baptist Theological Seminary. Suggested landmark: "Randa Road, by the Baptist Seminary". |
| 14 | Sabo Market Area | Major food and commodity market | **Keep.** Please confirm the market name; the map only shows Sabo Baptist Church on Ogbomoso–Ilorin Road. |
| 15 | Caretaker Area | Near Ogbomoso High School & Caretaker junction | **Keep** (please confirm). |
| 16 | Orita Nairabet | Active student residential and business hub | **Keep.** Please give a real landmark: "residential and business hub" does not help a customer find it. |

After merging: **11 areas.**

---

## 3. Areas to add (please tick the ones ECLAT CONNECT serves)

**Confirmed on the map:**

| Area | Where (from the map) |
|---|---|
| Atenda | Atenda market, Ogbomoso–Ilorin Road |
| Isale Afon | Isale Afon Road |
| Okelerin | Ogbomoso–Ikirun Road (First Baptist Church, Okelerin) |
| Oke Alapata | Oke Alapata Road |
| Ajegunle | Ajegunle Road |
| Arowomole | South of the town centre |
| Odo-Oru | Ogbomoso–Ikoyi Road |

**Known locally but not on the map (need a local landmark each):** Owode, Oja Igbo, Masifa, Sunsun, Oluwatedo, Ijeru, Apake, Kajola, Ogo Oluwa, Oke Ado.

Your team knows which of these customers actually come from. Add only the areas where you expect shops or customers.

---

## 4. For the senior developer

1. **Merge the duplicate areas** in section 2 (2 into 1, 4 into 3, 6 into 5, 8 into 7, 10 into 9). Move every shop, listing and request from the removed id to the kept id, then delete the removed id. The app already treats them as one, so nothing breaks before or after.
2. **Stop the default address.** Shops with no address are saved as "Under G / LAUTECH, Ogbomoso". Save the chosen area instead ("Takie Square, Ogbomoso"), or leave it empty.
3. **Fix the saved data** for shops and listings whose address names a different area from their `location_id` (for example the NIYOT STORE listings: area Isale General, address "Under G, Ogbomoso"). Setting the address to "<area>, Ogbomoso" where it names another area is enough.
4. **Return `location_id` on `/public/providers`.** Today only `location_area` comes back, and some shops have neither.
5. **Filter by area on the server across merged copies**, or after the merge (1) a single id is enough.
6. **Later:** latitude and longitude per shop, so "See on map" can drop an exact pin instead of searching by landmark.
