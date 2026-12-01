function exercise(id, name, muscle, secondary, equipment, difficulty, details) {
  return { id, name, muscle, secondary, equipment, difficulty, ...details };
}

export const exercises = [
  exercise("push-up", "Push-Up", "Chest", ["Triceps", "Shoulders", "Abs"], ["Bodyweight"], "Beginner", {
    aliases: ["press-up", "pushup"],
    description: "A horizontal press that trains your chest while your trunk holds a straight plank.",
    steps: ["Place your hands just outside shoulder width and extend your legs.", "Lower your chest toward the floor with your elbows angled back.", "Press the floor away and return to a straight-arm plank."],
    form: "Move your hips and shoulders together. Avoid letting your lower back sag.",
    safety: "Use a stable elevated surface if you lose control near the bottom.",
    prescription: "2–3 sets of 6–15 reps",
    variations: [{ name: "Incline Push-Up", id: "incline-push-up" }, { name: "Dumbbell Bench Press", id: "dumbbell-bench" }],
  }),
  exercise("incline-push-up", "Incline Push-Up", "Chest", ["Triceps", "Shoulders"], ["Bench"], "Beginner", {
    aliases: ["elevated pushup"],
    description: "An elevated push-up that reduces the amount of body weight you press.",
    steps: ["Put your hands on a sturdy bench and walk your feet back.", "Bend your elbows and bring your chest toward the bench.", "Press back to the start while keeping your body straight."],
    form: "Bring your chest toward the bench instead of leading with your chin.",
    safety: "Check that the surface cannot slide or tip before loading it.",
    prescription: "2–3 sets of 8–15 reps",
    variations: [{ name: "Wall push-up", note: "Use a wall for a more upright starting position." }, { name: "Push-Up", id: "push-up" }],
  }),
  exercise("dumbbell-bench", "Dumbbell Bench Press", "Chest", ["Triceps", "Shoulders"], ["Dumbbells", "Bench"], "Intermediate", {
    aliases: ["db flat press", "chest press"],
    description: "A flat-bench press that uses one dumbbell in each hand to train the chest.",
    steps: ["Sit with the dumbbells on your thighs and guide them into position as you lie back.", "Plant your feet and hold the dumbbells to either side of your chest.", "Press up, then lower slowly through a comfortable range."],
    form: "Keep your wrists over your elbows and your shoulder blades steady. Avoid bouncing at the bottom.",
    safety: "Use a manageable load and arrange help if you need it to get into or out of position.",
    prescription: "2–3 sets of 8–12 reps",
    variations: [{ name: "Incline dumbbell press", note: "Raise the bench slightly to shift more emphasis toward the upper chest." }, { name: "Push-Up", id: "push-up" }],
  }),
  exercise("pulldown", "Lat Pulldown", "Back", ["Biceps"], ["Cable machine"], "Beginner", {
    aliases: ["lat pull down", "vertical pull"],
    description: "A vertical pull that trains the lats and lets you adjust the resistance.",
    steps: ["Secure your thighs under the pad and grip the bar.", "Pull your elbows down until the bar approaches your upper chest.", "Let your arms extend slowly without lifting off the seat."],
    form: "Keep your torso mostly still and avoid swinging backward.",
    safety: "Pull in front of your body and control the weight stack as it descends.",
    prescription: "2–3 sets of 8–12 reps",
    variations: [{ name: "Neutral-grip pulldown", note: "Use a parallel-grip attachment and keep your palms facing each other." }, { name: "Pull-Up", id: "pull-up" }],
  }),
  exercise("pull-up", "Pull-Up", "Back", ["Biceps", "Abs"], ["Pull-up bar"], "Advanced", {
    aliases: ["pullup", "chin up", "vertical pull"],
    description: "A bodyweight vertical pull for the lats and elbow flexors.",
    steps: ["Start with an overhand grip and your arms extended.", "Drive your elbows down and lift until your chin clears the bar.", "Lower under control to your starting position."],
    form: "Keep your legs quiet and avoid craning your neck to reach the bar.",
    safety: "Use a secure bar and a stable step to reach it if needed.",
    prescription: "2–3 sets of 3–8 reps",
    variations: [{ name: "Chin-up", note: "Use an underhand grip to change the arm position." }, { name: "Lat Pulldown", id: "pulldown" }],
  }),
  exercise("dumbbell-row", "One-Arm Dumbbell Row", "Back", ["Biceps", "Shoulders"], ["Dumbbells", "Bench"], "Beginner", {
    aliases: ["single arm row", "horizontal pull"],
    description: "A supported horizontal pull that trains each side of your upper back separately.",
    steps: ["Brace one hand on a bench and hold a dumbbell in the other.", "Keep your torso still as you pull the dumbbell toward your lower ribs.", "Lower to a comfortable reach before repeating on the other side."],
    form: "Keep your shoulders roughly level. Avoid twisting to finish the lift.",
    safety: "Use a stable bench and reduce the load if you cannot control the lowering phase.",
    prescription: "2–3 sets of 8–12 reps per side",
    variations: [{ name: "Chest-supported row", note: "Lie against an incline bench and row one dumbbell in each hand." }],
  }),
  exercise("goblet-squat", "Goblet Squat", "Legs", ["Abs"], ["Dumbbells"], "Beginner", {
    aliases: ["quads", "quadriceps", "glutes", "lower body"],
    description: "A squat with a weight held in front of your chest, emphasizing the quads and glutes.",
    steps: ["Hold a dumbbell at your chest and set your feet at a comfortable width.", "Bend your hips and knees, keeping your feet flat.", "Stand by pressing through your whole foot."],
    form: "Let your knees track in the same direction as your toes. Avoid lifting your heels.",
    safety: "Use a depth you can control and reduce the weight if you lose balance.",
    prescription: "2–3 sets of 8–12 reps",
    variations: [{ name: "Bodyweight squat", note: "Practice the same movement without a weight." }, { name: "Barbell Back Squat", id: "back-squat" }],
  }),
  exercise("back-squat", "Barbell Back Squat", "Legs", ["Back", "Abs"], ["Barbell", "Squat rack"], "Advanced", {
    aliases: ["quads", "glutes", "lower body"],
    description: "A loaded squat that trains the quads and glutes while the torso stabilizes the bar.",
    steps: ["Rest the bar securely across your upper back and step out from the rack.", "Brace before bending at the hips and knees.", "Drive through your feet, stand fully, and return the bar to the rack when finished."],
    form: "Keep pressure over your midfoot and avoid shifting forward onto your toes.",
    safety: "Set rack safeties just below your controlled bottom position and practice with an empty bar.",
    prescription: "2–4 sets of 4–8 reps",
    variations: [{ name: "Goblet Squat", id: "goblet-squat" }],
  }),
  exercise("rdl", "Dumbbell Romanian Deadlift", "Legs", ["Back", "Abs"], ["Dumbbells"], "Intermediate", {
    aliases: ["rdl", "hamstrings", "glutes", "hinge", "posterior chain"],
    description: "A hip hinge that trains the hamstrings and glutes.",
    steps: ["Stand with dumbbells in front of your thighs and soften your knees.", "Send your hips backward as the dumbbells slide close to your legs.", "Stop at a controlled stretch and stand by bringing your hips forward."],
    form: "Keep the bend in your knees fairly constant. Avoid reaching the weights toward the floor.",
    safety: "Shorten the range if your back position changes.",
    prescription: "2–3 sets of 8–12 reps",
    variations: [{ name: "Barbell Romanian deadlift", note: "Use a barbell and keep it close to your thighs and shins." }],
  }),
  exercise("overhead-press", "Dumbbell Overhead Press", "Shoulders", ["Triceps", "Abs"], ["Dumbbells"], "Intermediate", {
    aliases: ["military press", "vertical press", "delts"],
    description: "A vertical press that trains the shoulders and triceps.",
    steps: ["Hold the dumbbells near shoulder height with your feet planted.", "Press the weights overhead without leaning back.", "Bring the weights back to shoulder height under control."],
    form: "Keep your ribs over your pelvis and your wrists over your elbows.",
    safety: "Use a pain-free range and make sure you have overhead clearance.",
    prescription: "2–3 sets of 6–12 reps",
    variations: [{ name: "Seated dumbbell press", note: "Use an upright bench to support your trunk." }],
  }),
  exercise("lateral-raise", "Dumbbell Lateral Raise", "Shoulders", [], ["Dumbbells"], "Beginner", {
    aliases: ["side raise", "delts"],
    description: "An isolation exercise that targets the side of the shoulder.",
    steps: ["Hold light dumbbells at your sides with a slight elbow bend.", "Raise your arms out and slightly forward to a comfortable height.", "Lower slowly to your sides."],
    form: "Lead with your upper arms and avoid swinging or shrugging.",
    safety: "Reduce the load or range if you cannot raise your arms smoothly.",
    prescription: "2–3 sets of 10–15 reps",
    variations: [{ name: "Cable lateral raise", note: "Use a low pulley to maintain tension near the bottom." }],
  }),
  exercise("dumbbell-curl", "Dumbbell Curl", "Biceps", ["Forearms"], ["Dumbbells"], "Beginner", {
    aliases: ["bicep curl", "arm curl"],
    description: "An elbow-flexion exercise that primarily trains the biceps.",
    steps: ["Stand with your arms at your sides and your palms facing forward.", "Bend your elbows to lift the dumbbells without swinging.", "Lower to the starting position under control."],
    form: "Keep your upper arms still and avoid bending your wrists backward.",
    safety: "Use lighter weights if you need to lean back to finish a rep.",
    prescription: "2–3 sets of 8–15 reps",
    variations: [{ name: "Hammer curl", note: "Keep your palms facing each other throughout the rep." }],
  }),
  exercise("pushdown", "Cable Triceps Pushdown", "Triceps", [], ["Cable machine"], "Beginner", {
    aliases: ["rope pressdown", "tricep extension"],
    description: "An elbow-extension exercise that targets the triceps.",
    steps: ["Attach a rope to a high pulley and hold it with elbows by your ribs.", "Straighten your elbows and move the rope toward your thighs.", "Let your elbows bend slowly to return."],
    form: "Keep your upper arms still and avoid using your torso to move the rope.",
    safety: "Check that the attachment and weight pin are fully secured.",
    prescription: "2–3 sets of 10–15 reps",
    variations: [{ name: "Straight-bar pushdown", note: "Swap the rope for a straight-bar attachment and use an overhand grip." }],
  }),
  exercise("plank", "Forearm Plank", "Abs", ["Shoulders", "Legs"], ["Bodyweight"], "Beginner", {
    aliases: ["core", "abdominals", "isometric"],
    description: "A timed core hold that trains your ability to keep your trunk steady.",
    steps: ["Place your elbows under your shoulders and extend your legs.", "Lift your hips to form a line from shoulders to heels.", "Breathe steadily and end the hold before your position changes."],
    form: "Keep your ribs and hips stacked and avoid letting your low back sag.",
    safety: "Use a shorter hold or keep your knees down if you cannot maintain position.",
    prescription: "2–3 holds of 15–40 seconds",
    variations: [{ name: "Knee plank", note: "Keep your knees grounded and form a straight line from shoulders to knees." }],
  }),
  exercise("dead-bug", "Dead Bug", "Abs", [], ["Bodyweight"], "Beginner", {
    aliases: ["core", "abdominals", "anti-extension"],
    description: "A slow core drill that challenges trunk stability as your arms and legs move.",
    steps: ["Lie on your back with arms up and hips and knees bent.", "Without letting your back arch, reach one arm and the opposite leg away.", "Return to the start and alternate sides."],
    form: "Exhale as you reach and avoid moving faster than you can control.",
    safety: "Shorten the reach if you lose control of your trunk.",
    prescription: "2–3 sets of 6–10 reps per side",
    variations: [{ name: "Heel taps", note: "Keep both arms still and tap one heel to the floor at a time." }],
  }),
  exercise("farmer-carry", "Farmer Carry", "Full Body", ["Abs", "Forearms", "Legs", "Shoulders"], ["Dumbbells"], "Intermediate", {
    aliases: ["farmers walk", "farmer's walk", "loaded carry", "grip"],
    description: "A loaded walk that trains grip and trunk stability.",
    steps: ["Pick up a dumbbell in each hand and stand tall.", "Walk with small, controlled steps and keep the weights by your sides.", "Stop and set the dumbbells down gently."],
    form: "Keep your shoulders level and avoid rushing or leaning.",
    safety: "Clear your walking path and stop before your grip gives out.",
    prescription: "2–3 carries of 20–40 seconds",
    variations: [{ name: "Suitcase carry", note: "Hold a weight on one side and switch hands between carries." }],
  }),
  exercise("bike", "Stationary Cycling", "Cardio", ["Legs"], ["Stationary bike"], "Beginner", {
    aliases: ["spin bike", "cycling", "aerobic", "endurance"],
    description: "Adjustable aerobic training that works the legs without requiring a running stride.",
    steps: ["Set the seat so your knee stays slightly bent at the bottom of the pedal stroke.", "Start pedaling at low resistance.", "Settle into a steady cadence and ease back down before stopping."],
    form: "Keep your hips steady and avoid gripping the handles tightly.",
    safety: "Secure your feet and verify the seat adjustment is locked before pedaling.",
    prescription: "10–25 minutes at a steady, conversational effort",
    variations: [{ name: "Recumbent cycling", note: "Use a supported seat and pedals positioned in front of you." }],
  }),
  exercise("split-squat", "Bodyweight Split Squat", "Legs", ["Abs"], ["Bodyweight"], "Beginner", {
    aliases: ["stationary lunge", "quads", "glutes", "unilateral strength"],
    description: "A staggered-stance exercise that trains the front leg while challenging balance.",
    steps: ["Stand with one foot forward and the back heel raised.", "Bend both knees to lower straight down.", "Push through the front foot to stand, then repeat on the other side."],
    form: "Keep the front foot flat and let the front knee track over your toes.",
    safety: "Hold a stable support if you need help balancing.",
    prescription: "2–3 sets of 6–12 reps per side",
    variations: [{ name: "Dumbbell split squat", note: "Hold light dumbbells at your sides once you can control the bodyweight version." }, { name: "Goblet Squat", id: "goblet-squat" }],
  }),
  exercise("walking", "Brisk Walking", "Cardio", ["Legs"], ["Bodyweight"], "Beginner", {
    aliases: ["walk", "aerobic", "low impact", "endurance"],
    description: "Steady cardio you can do on a suitable path or track.",
    steps: ["Start at an easy pace.", "Pick up the pace while keeping your stride comfortable.", "Ease back to a slower walk at the end."],
    form: "Look ahead, let your arms swing naturally, and avoid reaching far forward with each step.",
    safety: "Choose an even route with room to move.",
    prescription: "Track minutes at a pace that lets you talk",
    variations: [{ name: "Incline walking", note: "Use a gentle hill or a suitable treadmill incline." }, { name: "Stationary Cycling", id: "bike" }],
  }),
  exercise("wall-slide", "Wall Slide", "Mobility", ["Shoulders", "Back"], ["Bodyweight"], "Beginner", {
    aliases: ["warmup", "warm up", "shoulder mobility"],
    description: "A controlled shoulder movement that can fit into an upper-body warm-up.",
    steps: ["Stand with your upper back near a wall.", "Raise your arms slowly as far as you can comfortably control.", "Lower your arms and repeat."],
    form: "Avoid arching your lower back to gain extra range.",
    safety: "Keep the movement within a comfortable range without forcing your arms against the wall.",
    prescription: "1–2 sets of 6–10 smooth reps",
    variations: [{ name: "Face-the-wall slide", note: "Face the wall and slide your forearms upward with light contact." }],
  }),
];

export const machineEquipmentFilter = "All machines and cables";
const machineEquipment = /machine|ergometer|hack squat|leg press|leg curl|leg extension|pec deck|rower|bike|elliptical|treadmill|stair climber|ski erg/i;

export function filterExercises(catalog, { query = "", muscle = "", equipment = "", difficulty = "" } = {}) {
  const tokens = normalize(query).split(" ").filter(Boolean);

  return catalog.filter((item) => {
    if (muscle && item.muscle !== muscle) return false;
    if (equipment === machineEquipmentFilter) {
      if (!item.machine && !item.equipment.some((kit) => machineEquipment.test(kit))) return false;
    } else if (equipment && !item.equipment.includes(equipment)) {
      return false;
    }
    if (difficulty && item.difficulty !== difficulty) return false;

    if (!tokens.length) return true;

    const searchable = normalize([
      item.name, item.muscle, ...item.secondary, ...item.equipment,
      ["Cardio", "Mobility"].includes(item.muscle) ? "" : "strength resistance training",
      ...item.aliases, ...item.variations.map((variation) => variation.name),
    ].join(" "));

    return tokens.every((token) => searchable.includes(token));
  });
}

function normalize(value) {
  return value.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
