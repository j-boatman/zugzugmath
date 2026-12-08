-- WoW Forever Stats: stat values for your build and upgrade checks on item tooltips.
-- The numbers come from Data.lua, which tools/build.py generates from data/stats.json.
local ADDON, ns = ...
local D = ns.Data
local DB

local PREFIX = "|cfff2c14eWoW Forever Stats:|r "
local function say(msg) print(PREFIX .. msg) end

-- ---------- helpers ----------
local function fmt(x, dp)
  dp = dp or 2
  local s = string.format("%." .. dp .. "f", math.abs(x))
  s = s:gsub("(%..-)0+$", "%1"):gsub("%.$", "")
  return s
end
local function signed(x, dp)
  if x > 0 then return "+" .. fmt(x, dp) elseif x < 0 then return "-" .. fmt(x, dp) end
  return "0"
end
local function colored(x, text, goodWhenUp)
  if goodWhenUp == nil then goodWhenUp = true end
  local good = (x > 0) == goodWhenUp
  return (good and "|cff40d070" or "|cffff6060") .. text .. "|r"
end

-- ---------- who am I ----------
local CLASS = { WARRIOR = "Warrior", PALADIN = "Paladin", HUNTER = "Hunter", ROGUE = "Rogue", PRIEST = "Priest",
  SHAMAN = "Shaman", MAGE = "Mage", WARLOCK = "Warlock", DRUID = "Druid" }
local RACE_TOKEN = { NightElf = "Night Elf", Scourge = "Undead" }

local function playerClass()
  local _, token = UnitClass("player")
  return CLASS[token or ""]
end

local function playerRace()
  local name, token = UnitRace("player")
  if name and D.races[name] then return name end
  if token and RACE_TOKEN[token] then return RACE_TOKEN[token] end
  if token and D.races[token] then return token end
  local text = (name or "") .. (token or "")
  if text:find("Skyborne") or text:find("Skyborn") then
    return UnitFactionGroup("player") == "Horde" and "Windshaper Skyborne" or "High Order Skyborne"
  end
  return nil
end

local function specOf()
  local cls = playerClass()
  if not cls or not D.classes[cls] then return nil end
  local list = D.specs[cls]
  local pick = list[1]
  for _, s in ipairs(list) do if s.name == DB.spec then pick = s end end
  local sp = {}
  for k, v in pairs(D.classes[cls]) do sp[k] = v end
  for k, v in pairs(pick) do sp[k] = v end
  sp.class = cls
  return sp
end

local function raceBonus(key)
  local r = playerRace()
  local p = r and D.races[r] and D.races[r].passive
  return (p and p[key]) or 0
end

-- ---------- player numbers ----------
local function myArmor()
  local ok, base, effective = pcall(UnitArmor, "player")
  if not ok then return 0 end
  return effective or base or 0
end
local function myDefense()
  if not UnitDefense then return nil end
  local ok, base, mod = pcall(UnitDefense, "player")
  if not ok or not base then return nil end
  return base + (mod or 0)
end

-- ---------- item stats ----------
local KEYS = {
  str = { "ITEM_MOD_STRENGTH_SHORT" }, agi = { "ITEM_MOD_AGILITY_SHORT" }, sta = { "ITEM_MOD_STAMINA_SHORT" },
  int = { "ITEM_MOD_INTELLECT_SHORT" }, spi = { "ITEM_MOD_SPIRIT_SHORT" },
  ap = { "ITEM_MOD_ATTACK_POWER_SHORT" }, rap = { "ITEM_MOD_RANGED_ATTACK_POWER_SHORT" },
  crit = { "ITEM_MOD_CRIT_RATING_SHORT", "ITEM_MOD_CRIT_MELEE_RATING_SHORT", "ITEM_MOD_CRIT_SPELL_RATING_SHORT" },
  hit = { "ITEM_MOD_HIT_RATING_SHORT", "ITEM_MOD_HIT_MELEE_RATING_SHORT", "ITEM_MOD_HIT_SPELL_RATING_SHORT" },
  sp = { "ITEM_MOD_SPELL_POWER_SHORT", "ITEM_MOD_SPELL_DAMAGE_DONE_SHORT" },
  hp = { "ITEM_MOD_SPELL_HEALING_DONE_SHORT" }, mp5 = { "ITEM_MOD_POWER_REGEN0_SHORT", "ITEM_MOD_MANA_REGENERATION_SHORT" },
  armor = { "RESISTANCE0_NAME" }, def = { "ITEM_MOD_DEFENSE_SKILL_RATING_SHORT" },
  dodge = { "ITEM_MOD_DODGE_RATING_SHORT" }, block = { "ITEM_MOD_BLOCK_VALUE_SHORT" },
  wdps = { "ITEM_MOD_DAMAGE_PER_SECOND_SHORT" },
}
local GetStats = (C_Item and C_Item.GetItemStats) or GetItemStats

local function itemStats(link)
  local out = {}
  for k in pairs(KEYS) do out[k] = 0 end
  if not link or not GetStats then return out end
  local ok, raw = pcall(GetStats, link)
  if not ok or type(raw) ~= "table" then return out end
  for k, names in pairs(KEYS) do
    for _, n in ipairs(names) do out[k] = out[k] + (raw[n] or 0) end
  end
  return out
end

-- equip location -> inventory slots it can go in
local SLOTS = {
  INVTYPE_HEAD = { 1 }, INVTYPE_NECK = { 2 }, INVTYPE_SHOULDER = { 3 }, INVTYPE_BODY = { 4 }, INVTYPE_CHEST = { 5 },
  INVTYPE_ROBE = { 5 }, INVTYPE_WAIST = { 6 }, INVTYPE_LEGS = { 7 }, INVTYPE_FEET = { 8 }, INVTYPE_WRIST = { 9 },
  INVTYPE_HAND = { 10 }, INVTYPE_FINGER = { 11, 12 }, INVTYPE_TRINKET = { 13, 14 }, INVTYPE_CLOAK = { 15 },
  INVTYPE_WEAPON = { 16, 17 }, INVTYPE_2HWEAPON = { 16 }, INVTYPE_WEAPONMAINHAND = { 16 },
  INVTYPE_WEAPONOFFHAND = { 17 }, INVTYPE_SHIELD = { 17 }, INVTYPE_HOLDABLE = { 17 },
  INVTYPE_RANGED = { 18 }, INVTYPE_RANGEDRIGHT = { 18 }, INVTYPE_THROWN = { 18 }, INVTYPE_RELIC = { 18 },
}
local function equipLoc(link)
  if C_Item and C_Item.GetItemInfoInstant then
    local _, _, _, loc = C_Item.GetItemInfoInstant(link)
    return loc
  elseif GetItemInfoInstant then
    local _, _, _, loc = GetItemInfoInstant(link)
    return loc
  end
end

-- ---------- the math (same rules as the web page) ----------
local R = D.rules

local function dpsDelta(sp, d, myDps)
  local ap = d.str * sp.str + d.agi * (sp.agiAP or 0) + d.ap + (sp.class == "Hunter" and d.rap or 0)
  local crit = d.crit
  if sp.agiCrit then crit = crit + d.agi / sp.agiCrit end
  if sp.intCrit then crit = crit + d.int / sp.intCrit end
  return ap / R.apPerDps + d.wdps + myDps * 0.01 * R.meleeCritBonus * crit + myDps * 0.01 * d.hit
end

local function diff(a, b)
  local d = {}
  for k in pairs(KEYS) do d[k] = (b[k] or 0) - (a[k] or 0) end
  return d
end

-- returns headline, detail (both strings) or nil
local function describe(sp, d)
  local myDps = DB.dps or 150
  local tauren = 1 + raceBonus("healthPct") / 100
  if sp.role == "p" then
    local x = dpsDelta(sp, d, myDps)
    if math.abs(x) < 0.05 then return "About the same DPS" end
    return colored(x, signed(x) .. " DPS") .. string.format(" (%s%%) for you", signed(x / myDps * 100, 1))
  elseif sp.role == "t" then
    local hp = d.sta * R.healthPerStamina * tauren
    local hpLo = d.sta * (R.healthPerStaminaMin or R.healthPerStamina) * tauren -- sources differ: 10 or 15
    local arm = d.armor + R.armorPerAgility * d.agi
    local dodge = d.dodge + d.agi / sp.agiDodge + d.def * R.defensePerPointPct
    local parts = {}
    if math.abs(hp) >= 1 then parts[#parts + 1] = colored(hp, signed(hpLo, 0) .. " to " .. signed(hp, 0) .. " Health") end
    if math.abs(arm) >= 1 then parts[#parts + 1] = colored(arm, signed(arm, 0) .. " Armor") end
    if math.abs(dodge) >= 0.01 then parts[#parts + 1] = colored(dodge, signed(dodge, 2) .. "% Dodge") end
    if d.def ~= 0 then parts[#parts + 1] = colored(d.def, signed(d.def, 0) .. " Defense") end
    if #parts == 0 then return "No survival change" end
    return table.concat(parts, ", ")
  else
    local power = sp.role == "h" and d.hp or d.sp
    local crit = d.crit + (sp.intCrit and d.int / sp.intCrit or 0)
    local mana = d.int * R.manaPerIntellect * (1 + raceBonus("resourcePct") / 100)
    local parts = {}
    if power ~= 0 then parts[#parts + 1] = colored(power, signed(power, 0) .. (sp.role == "h" and " Healing" or " Spell Power")) end
    if math.abs(crit) >= 0.01 then parts[#parts + 1] = colored(crit, signed(crit, 2) .. "% crit") end
    if math.abs(mana) >= 1 then parts[#parts + 1] = colored(mana, signed(mana, 0) .. " Mana") end
    if d.mp5 ~= 0 then parts[#parts + 1] = colored(d.mp5, signed(d.mp5, 0) .. " mp5") end
    if #parts == 0 then return "No spell stat change" end
    return table.concat(parts, ", ")
  end
end

local function compareLink(link)
  local sp = specOf()
  if not sp then return nil end
  local loc = equipLoc(link)
  local slots = loc and SLOTS[loc]
  if not slots then return nil end
  local new = itemStats(link)
  -- compare against the weaker of the slots it could replace (rings, trinkets, one-handers)
  local best, bestScore
  for _, slot in ipairs(slots) do
    local cur = GetInventoryItemLink("player", slot)
    if cur == link then return nil end -- hovering the item you already wear
    local d = diff(itemStats(cur), new)
    local score = sp.role == "p" and dpsDelta(sp, d, DB.dps or 150) or (d.sta + d.int + d.agi + d.str)
    if not bestScore or score > bestScore then best, bestScore = d, score end
  end
  return describe(sp, best)
end

-- ---------- tooltips ----------
local function onTooltip(tt)
  if not DB or DB.tooltip == false then return end
  if not tt.GetItem then return end
  local _, link = tt:GetItem()
  if not link then return end
  local ok, line = pcall(compareLink, link)
  if ok and line then
    tt:AddLine(" ")
    tt:AddLine("|cfff2c14eVs equipped:|r " .. line, 1, 1, 1, true)
    tt:Show()
  end
end

local function hookTooltips()
  if TooltipDataProcessor and Enum and Enum.TooltipDataType and Enum.TooltipDataType.Item then
    TooltipDataProcessor.AddTooltipPostCall(Enum.TooltipDataType.Item, function(tt)
      if tt == GameTooltip or tt == ItemRefTooltip then onTooltip(tt) end
    end)
  else
    GameTooltip:HookScript("OnTooltipSetItem", onTooltip)
    if ItemRefTooltip then ItemRefTooltip:HookScript("OnTooltipSetItem", onTooltip) end
  end
end

-- ---------- /wfs ----------
local function showValues()
  local sp = specOf()
  if not sp then say("Couldn't read your class.") return end
  local race = playerRace() or "Unknown race"
  local myDps = DB.dps or 150
  say(string.format("%s %s %s (data v%s, game %s)", race, sp.name, sp.class, D.version, D.game.patch))
  local hpPer = R.healthPerStamina * (1 + raceBonus("healthPct") / 100)
  local hpLoPer = (R.healthPerStaminaMin or R.healthPerStamina) * (1 + raceBonus("healthPct") / 100)
  if sp.role == "p" then
    local str = sp.str / R.apPerDps
    local agi = (sp.agiAP or 0) / R.apPerDps + (sp.agiCrit and myDps * 0.01 / sp.agiCrit or 0)
    say(string.format("At %s DPS: 1 Strength = %s DPS, 1 Agility = %s DPS, 1%% crit or hit = %s DPS",
      fmt(myDps, 0), fmt(str, 3), fmt(agi, 3), fmt(myDps * 0.01)))
    if sp.agiCrit and sp.str > (sp.agiAP or 0) then
      local x = (sp.str - (sp.agiAP or 0)) / R.apPerDps * sp.agiCrit * 100
      say(string.format("Agility overtakes Strength at about %s DPS. Right now %s is better.", fmt(x, 0),
        myDps > x and "Agility" or "Strength"))
    else
      say("Agility is always your best primary stat.")
    end
  elseif sp.role == "t" then
    local def = myDefense()
    say(string.format("1 Stamina = %s to %s Health (sources differ). 1 Agility = 2 Armor + %s%% Dodge. 1 Defense = 0.04%%.", fmt(hpLoPer, 2), fmt(hpPer, 2), fmt(1 / sp.agiDodge, 3)))
    local arm = myArmor()
    local k = 400 + 85 * R.bossLevel
    say(string.format("Your Armor %s cuts %s%% physical damage vs level %d.", fmt(arm, 0), fmt(arm / (arm + k) * 100, 1), R.bossLevel))
    if def then
      say(def >= R.defenseTarget and "Defense: crit immune vs raid bosses." or
        string.format("Defense: %s more to reach %d.", fmt(R.defenseTarget - def, 0), R.defenseTarget))
    end
  else
    local unit = sp.role == "h" and "HPS" or "DPS"
    say(string.format("1 Intellect = %s Mana%s. Spell or Healing Power on gear matters most.",
      fmt(R.manaPerIntellect * (1 + raceBonus("resourcePct") / 100), 2),
      sp.intCrit and string.format(" + %s %s from crit at %s %s", fmt(myDps * 0.01 * R.spellCritBonus / sp.intCrit, 4), unit, fmt(myDps, 0), unit) or ""))
  end
end

local function specList()
  local cls = playerClass()
  local names = {}
  for i, s in ipairs(D.specs[cls] or {}) do names[#names + 1] = i .. " " .. s.name end
  return table.concat(names, ", ")
end

SLASH_WOWFOREVERSTATS1 = "/wfs"
SlashCmdList.WOWFOREVERSTATS = function(msg)
  msg = (msg or ""):gsub("^%s+", ""):gsub("%s+$", "")
  local cmd, rest = msg:match("^(%S*)%s*(.-)$")
  cmd = (cmd or ""):lower()
  if cmd == "" or cmd == "show" then
    showValues()
  elseif cmd == "spec" then
    local cls = playerClass()
    local list = D.specs[cls] or {}
    local n = tonumber(rest)
    local found
    for i, s in ipairs(list) do
      if i == n or s.name:lower() == rest:lower() then found = s.name end
    end
    if found then DB.spec = found say("Spec set to " .. found .. ".") showValues()
    else say("Pick a spec: " .. specList() .. ". Example: /wfs spec 3") end
  elseif cmd == "dps" then
    local n = tonumber(rest)
    if n and n > 0 then DB.dps = n say("Your DPS (or HPS) set to " .. fmt(n, 0) .. ".") showValues()
    else say("Enter your DPS or HPS, e.g. /wfs dps 150") end
  elseif cmd == "tooltip" then
    DB.tooltip = rest:lower() ~= "off"
    say("Tooltip comparison " .. (DB.tooltip and "on." or "off."))
  else
    say("/wfs show values · /wfs spec <number or name> · /wfs dps <number> · /wfs tooltip on|off")
  end
end

-- ---------- start ----------
local f = CreateFrame("Frame")
f:RegisterEvent("PLAYER_LOGIN")
f:SetScript("OnEvent", function()
  WoWForeverStatsDB = WoWForeverStatsDB or {}
  DB = WoWForeverStatsDB
  if DB.tooltip == nil then DB.tooltip = true end
  DB.dps = DB.dps or 150
  local cls = playerClass()
  if not DB.spec and cls and D.specs[cls] then DB.spec = D.specs[cls][1].name end
  hookTooltips()
  local iface = select(4, GetBuildInfo())
  if iface and D.game.interface and iface ~= D.game.interface then
    say(string.format("Stat data is for game version %s; you're on %s. Numbers may be out of date until the next update.",
      tostring(D.game.interface), tostring(iface)))
  end
  say("Loaded. Spec: " .. (DB.spec or "?") .. ". Type /wfs for help, /wfs spec to change it.")
end)
