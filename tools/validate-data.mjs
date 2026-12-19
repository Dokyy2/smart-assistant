import fs from "node:fs";
import vm from "node:vm";

globalThis.window = {};
for (const file of ["data/services.js", "data/cairo-health-offices.js", "data/cairo-hospitals.js", "data/vaccination-schedule.js"]) {
  vm.runInThisContext(fs.readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
}

const errors = [];
const warnings = [];
const services = window.services || [];
const offices = window.cairoHealthOffices || [];
const hospitals = window.cairoHospitals || {};
const vaccines = window.vaccinationSchedule || [];

if (!services.length) errors.push("No services found");
for (const service of services) {
  if (!service.name || !service.desc) errors.push(`Service missing name/desc: ${JSON.stringify(service).slice(0, 80)}`);
  if (!Array.isArray(service.keywords) || service.keywords.length < 3) warnings.push(`Service has few keywords: ${service.name}`);
}
const serviceNames = services.map(s => s.name);
if (new Set(serviceNames).size !== serviceNames.length) errors.push("Duplicate service names");

let officeCount = 0;
for (const area of offices) {
  if (!area.area || !Array.isArray(area.offices)) errors.push(`Invalid office area: ${area.area || "unknown"}`);
  for (const office of area.offices || []) {
    officeCount++;
    const [name, address] = Array.isArray(office) ? office : [office.name, office.address];
    if (!name || !address) errors.push(`Office missing name/address in ${area.area}`);
  }
}
const hospitalEntries = Object.values(hospitals).flat();
for (const hospital of hospitalEntries) {
  if (!hospital.name || !hospital.address) errors.push(`Hospital missing name/address: ${hospital.name || "unknown"}`);
}
if (!vaccines.length) errors.push("No vaccination schedule found");
for (const group of vaccines) {
  if (!group.age || !Array.isArray(group.vaccines) || !group.vaccines.length) errors.push(`Invalid vaccine group: ${group.age || "unknown"}`);
}

console.log(`Services: ${services.length}`);
console.log(`Office areas: ${offices.length}; offices: ${officeCount}`);
console.log(`Hospital areas: ${Object.keys(hospitals).length}; entries: ${hospitalEntries.length}`);
console.log(`Vaccine age groups: ${vaccines.length}`);
for (const warning of warnings) console.warn(`Warning: ${warning}`);
if (errors.length) {
  for (const error of errors) console.error(`Error: ${error}`);
  process.exit(1);
}
console.log("Data validation passed.");
