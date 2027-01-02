#!/usr/bin/env python3
"""Render-ready, source-ordered public instructions, paraphrased from the complete
record-type screenshots in evidence/layout/source-shots (2026-12-31).
This adds public service copy and neutral field labels only; it does not change
the contract, keys, options, requiredness or range of any private form field.
"""
import json
from pathlib import Path

app = Path(__file__).resolve().parents[1]
catalog_file = app / "catalog/services.json"

def anchor(text, href): return {"text": text, "href": href}
def paragraph(*parts): return {"type": "paragraph", "parts": list(parts)}
def framed(*paragraphs, tone="warning"): return {"type": "notice", "tone": tone, "paragraphs": [list(x) for x in paragraphs]}
def item(*parts): return {"parts": list(parts)}
def bullets(title, *items): return {"type": "bullets", "title": title, "items": list(items)}
def heading(text): return {"type": "heading", "text": text}
def contact(*parts): return {"type": "contact", "parts": list(parts)}

AUTH = "/categories/1082/record-types/6470"
SOLAR = "/categories/1087/record-types/6532"
KITCHEN = "/categories/1082/record-types/6477"
ELEC = "/categories/1087/record-types/6474"
PLUMB = "/categories/1088/record-types/6475"
ALARM = "/categories/1081/record-types/6430"
HOWTO = "https://www.sf.gov/permitsf-how-tos/"
PTS = "https://dbiweb02.sfgov.org/dbipts/"
PORT = "https://www.sfport.com/constructionpermits"
BUILDING = "https://sf.gov/topics/building-permits"
EVENTS = "https://sf.gov/EventPermits"
USE = "https://www.sf.gov/existing-uses-in-building-permits"
FIXTURE = "https://www.sfpuc.gov/accounts-services/service-installations/water-service-installation"
ELECTRICAL_CODE = "https://media.api.sf.gov/documents/2025_SF_Electrical_Code.pdf#page=5"
PLUMBING_CODE = "https://media.api.sf.gov/documents/2025_SFPC.pdf#page=5"
SFFD_BULLETIN = "https://sf-fire.org/201-fire-alarm-submittal"
WATERFAQ = "https://sf-fire.org/water-flow-faqs"
PARKS = "https://recpark.sf.gov/424/Special-Events"

def help_note(howto=True, phone=False):
    intro = "For help completing this application, contact "
    if phone:
        return contact(intro, "the PermitSF form hotline (628-652-7488) or PermitSF@sfgov.org.")
    if howto:
        return contact(intro, "PermitSF@sfgov.org or consult the ", anchor("PermitSF portal how-tos", HOWTO), ".")
    return contact(intro, "PermitSF@sfgov.org.")

def early_auth():
    return ["For immediate issuance of an eligible permit, have the applicant name and email listed on a ",
            anchor("contractor authorization record", AUTH), " no fewer than two business days before the application."]

def new_only():
    return paragraph("Use this application for new permits only. Existing permits whose numbers start with their application year use the ",
                     anchor("DBI Permit Tracking System", PTS), " for inspection scheduling.")

def port_note(trade):
    return paragraph("Work on Port property requires a construction permit through the ",
                     anchor("Port Permit Desk", PORT), ". Then use the project's pier address when applying for the " + trade + " permit.")

def revision():
    return framed(("Note about as-build permits: Revisions to a previous permit follow its original filing route. Amend online permits online, while revisions to paper-filed permits must also be filed on paper.",))

guidance = {
"contractor-authorization": [
    paragraph("Note: This application registers contractor representatives rather than authorizing building work. On a phone, you can add an image directly without reformatting it."),
    paragraph("Only the contractor license holder may register an authorization. The submission number identifies your AUTH record."),
    paragraph("Representatives linked to the license through the AUTH record do not have to present agent forms or a driver's license each time they request a permit. The record enables immediate issuance for eligible projects."),
    paragraph("Before applying, have each representative ", anchor("create a PermitSF account", "/sign-up"), " using their own email address."),
    bullets("The form asks for:",
        "Business name or Contractors State License Board (CSLB) license number.",
        "San Francisco Business Account Number (BAN).",
        "Government ID in JPG/JPEG format, such as a driver's license, state ID, alien registration card, passport, or notarized form.",
        "Each representative's full name and the email address used to register their PermitSF account."),
    help_note(),
    heading("After you apply"),
    paragraph("Staff review the request and check the license and its CSLB personnel listing. Approved representatives are linked to the contractor in PermitSF, with a two-business-day target.")
],
"doors-siding-windows": [
    paragraph("Apply for like-for-like replacement of doors, exterior siding or windows without moving or resizing wall openings. The form directs applicants to the relevant permit process based on their answers."),
    paragraph("The fee will be assessed after the application has been reviewed. Most applications are targeted for approval in two business days."),
    framed(("Changing the size or position of openings, including adding or enlarging a door or window, requires the in-person ", anchor("over-the-counter permitting process",BUILDING), " rather than this application.",), tone="danger"),
    paragraph("Only one application may be accepted for the same project. A duplicate address and work scope will result in cancellation of the new application."),
    help_note(),
    bullets("The form asks for:",
        item("Building construction type, occupancy classification and ",anchor("existing use",USE),"."),
        "Whether changes are visible from a street, without taking screening vegetation into account.",
        "Floor on which the work will occur.",
        "Estimated cost of both labor and materials.",
        "Contractor license number and Business Account Number (BAN), when construction is being performed by a contractor.",
        "For the owner’s authorized representative, the completed final portion of the Property Owner Authorization form and the owner's driver's license.",
        "For a contractor’s representative, the completed final portion of the Contractor Authorization form and the contractor's driver's license.",
        "For storefront projects, business details including the BAN and First Year Free status.",
        "For a landmark historic building, the Planning Approval Letter."),
    bullets("Additional information for windows:",
        "Number of replacement windows.",
        "Whether the window operation will change.",
        "Whether a window serves as an emergency escape and rescue opening (EERO); one is required for each room used for sleeping.",
        "Whether any replacement is less than three feet from a property boundary.",
        "Dimensions, position, operation and materials of the windows in question.",
        "Photographs of window locations, when available."),
    bullets("Additional information for skylights:",
        "Mounting type.",
        "Number of replacement skylights or light tubes.",
        "Whether any replacement is less than five feet from the property line, and if so whether a fire-rated parapet runs around the perimeter."),
    bullets("Additional information for doors:",
        "Number of doors to be replaced.",
        "Whether the direction of swing will change.",
        "Materials of the current and proposed doors.",
        "Photographs of the door locations, when available."),
    bullets("Additional information for siding:",
        "Area, in square feet, affected by the siding repair or replacement.",
        "Proportion of the existing siding to be replaced.",
        "Whether siding unit weight will change by over ten percent.",
        "Materials of the existing and replacement siding.",
        "Existing and replacement patterns, for example horizontal siding, vertical siding, stucco or shingles.")
],
"reroofing": [
    paragraph("Installing, repairing or removing roof covering requires a reroofing permit."),
    paragraph(*early_auth(), " This applies to non-historic houses and apartment buildings. If the authorization is not already in place, staff will process the application manually."),
    paragraph("Historic residential projects and commercial reroofing projects receive staff review. Their target processing time is two business days."),
    bullets("Use this form only for work that:",
        "Does not need construction plans.",
        "Does not replace structural parts, including framing, deck or sheathing."),
    framed(("Where plans or structural replacement are necessary, apply through the ",anchor("over-the-counter building permit process",BUILDING)," instead.",), tone="danger"),
    bullets("The form asks for:",
        "Construction classification, occupancy class and number of building stories.",
        "Whether changes will be visible from the street.",
        "For landmark historic buildings, a Planning Approval Letter or confirmation from Planning that one is unnecessary.",
        "Roof-covering materials, both existing and proposed.",
        "Whether the roof is flat or pitched.",
        "Other affected rooftop elements such as skylights and solar panels.",
        "Whether hot work is planned, including operations involving sparks, flame or heat that could ignite combustible material.",
        "Photos of the existing covering; required on landmark historic buildings.",
        "Cool-roof information for commercial reroofing that replaces more than half of the roof area or 2,000 square feet.",
        "Length and duration of any necessary street occupancy; the Public Works Street Space Permit is included in the reroofing fee.",
        "Estimated project valuation."),
    bullets("If applying as an agent for a licensed contractor without existing PermitSF authorization, provide:",
        "The contractor's driver's license.",
        "The completed final part of the Licensed Contractor Statement Form."),
    help_note()
],
"sign-awning": [
    paragraph("A sign or awning permit is required for new installations, substantial repairs, relocation or legalization of existing signs and awnings. Most applications are targeted for review and approval within two business days."),
    paragraph("One application can cover several signs or awnings at a single address."),
    bullets("The form asks for:",
        item("Building occupancy, construction type, ",anchor("existing use",USE)," and number of stories."),
        "Kinds of signs or awnings proposed.",
        "Whether a sign or awning will be lit.",
        "Vertical clearance between ground level and the underside of the frame.",
        "Sign or awning length, width and height, in feet.",
        "Thickness or depth of the structure.",
        "Its weight.",
        "How far the structure projects from the building, in feet.",
        "Attachment method to the building or ground.",
        "Planning Approval Letter for work on a landmark historic building.",
        "Contractor license information and Business Account Number (BAN).",
        "For newly installed structures, a PDF of the plans under the Plans attachment category.",
        "For legalization work, a PDF of photographs annotated with dimensions, attached under Plans. Samples are available in English, Chinese, Spanish, Filipino and Vietnamese.",
        "Estimated project valuation."),
    bullets("When your application is on behalf of a property owner, also provide:",
        "The owner's driver's license.",
        "The completed final section of the Property Owner Disclosure Form."),
    bullets("When applying for a licensed contractor without recorded authorization, also provide:",
        "The contractor's driver's license.",
        "The completed final part of the Licensed Contractor Statement Form."),
    help_note()
],
"kitchen-bath": [
    paragraph("Renovating or replacing kitchen or bathroom fixtures, including switching between a tub and shower, requires this permit."),
    paragraph("For immediate permit issuance, the applicant's name and email must be associated with a B contractor's ",anchor("authorization record",AUTH)," at least two business days beforehand."),
    bullets("Only use this application when:",
        "Work has no movement or removal of walls and does not require plans.",
        "Work is in a residence classified R-3, or in a unit in an R-2 apartment building.",
        "The kitchen or bathroom being remodeled is already legally permitted.",
        "The applicant is the performing B contractor or the property owner."),
    framed(("For work requiring plans in an R-2 or R-3 building, or legalization of unpermitted kitchens or bathrooms, use the ",anchor("over-the-counter building permit process",BUILDING),".",),
            ("Work on a building outside R-2 or R-3 occupancy requires the separate ",anchor("in-house building permit review process",BUILDING),".",),tone="danger"),
    bullets("The form asks for:",
        item("Construction type, occupancy, ",anchor("existing use",USE),", number of stories and floor locations of the work."),
        "The number of kitchens or bathrooms involved and the floors where they are located.",
        "Estimated value of all labor and materials.",
        "Whether plumbing and electrical work is part of the remodel.",
        "Information about the B contractor performing the work, for contractor applicants.",
        "Completed final part of the Contractor Authorization form plus the contractor's driver's license for agents not linked to an AUTH record."),
    paragraph("Where electrical or plumbing work is included, the portal prompts applicants after submission to complete separate ",anchor("electrical",ELEC)," and ",anchor("plumbing",PLUMB)," permit applications. Fees are assessed individually according to the work covered by each permit."),
    paragraph("Immediate issuance of related plumbing and electrical permits to a B contractor is available only when they are connected to a kitchen or bathroom permit."),
    help_note(howto=False,phone=True)
],
"electrical-standard": [
    framed(tuple(early_auth()),("A contractor holding only a B license may receive an electrical permit immediately only for electrical work directly linked to a ",anchor("kitchen or bathroom permit",KITCHEN)," in PermitSF. Staff review all other work, and the B-only contractor must have both a building permit and a plumbing/mechanical permit for that scope.",)),
    new_only(),
    paragraph("Electrical permits cover new wiring and modifications, additions or extensions to existing installations. This form covers work inside buildings or other places with a street address. Installation or replacement of photovoltaic panels requires a separate ",anchor("solar permit",SOLAR),"."),
    bullets("The form asks for:",
        "Building use (residential or commercial) and the floor of the work.",
        "Electrical work classification: general residential or commercial wiring, service distribution and utilization equipment, fire warning and controlled devices, or other electrical work.",
        "Device or outlet count.",
        "Area of the space to be wired."),
    bullets("Depending on the work and building, also provide:",
        "Overall building area in which work takes place.",
        "Number of rooms or dwelling units.",
        "Amperage of service distribution or utilization equipment.",
        "Number of additional items or components being installed.",
        "Associated building permit numbers, when applicable."),
    port_note("electrical"),
    help_note()
],
"solar-storage": [
    framed(("For immediate issuance of a SolarAPP+ permit, the applicant's name and email must be on a ",anchor("contractor authorization (AUTH) record",AUTH)," at least two business days in advance.",),
           ("Projects other than SolarAPP+ approvals require staff review.",)),
    new_only(),
    paragraph("This permit covers installation of a solar photovoltaic (PV) system, optionally with energy storage system (ESS) batteries, including SolarAPP+ approvals."),
    paragraph("Note: C-10 and C-46 contractors are eligible for this permit. A standalone ESS installation without photovoltaic panels can be performed only by a C-10 contractor."),
    bullets("The form collects:",
        "Building address and occupancy classification.",
        "Estimated project valuation.",
        "Number of PV modules.",
        "Wattage per module.",
        "ESS count, combined kilowatt-hour capacity and spacing between units.",
        "SolarAPP+ approval ID and related details for those projects.",
        "Contractor information.",
        "Business information, if work is for a business."),
    bullets("Supporting uploads:",
        "Plan drawings for projects not approved through SolarAPP+.",
        "Equipment data sheets.",
        "ESS 9540A test results when battery units are proposed less than three feet apart; results can be included in the plans.",
        "SolarAPP+ approval and specification sheet when applicable.",
        "Contractor authorization form's final section and contractor driver's license where the applicant represents a contractor without being linked to an AUTH record."),
    help_note(howto=False)
],
"electrical-non-addressed": [
    framed(tuple(early_auth())),
    new_only(),
    paragraph("An electrical permit covers installing new wiring or making changes, extensions or additions to existing wiring. Use this service for locations without a standard street address, including utility poles, transit stops, advertising kiosks and wireless facilities."),
    bullets("The form asks for:",
        "Electrical permit classification, such as service distribution/utilization equipment, signs, data systems or security equipment.",
        "Device count."),
    bullets("Depending on the work, also provide:",
        "Amperage of service distribution and other utilization equipment.",
        "Number of items or components being installed."),
    help_note(howto=False)
],
"plumbing-mechanical": [
    framed(tuple(early_auth()),("A contractor with a B license only may get a plumbing permit immediately when the work is directly connected to a ",anchor("kitchen or bathroom permit",KITCHEN),". All other scopes require staff review; the B-only contractor must have a building permit and an electrical permit for that scope.",)),
    new_only(),
    paragraph("Plumbing and mechanical work requires a permit before cutting into or replacing piping carrying water, gas, warm or cool air. Submit separate permit applications for plumbing work and mechanical work."),
    bullets("The form asks for:",
        item("Building information: residential or commercial, ",anchor("existing use",USE),", number of stories and affected floors."),
        "Plumbing or mechanical work category.",
        "Number of units or floors involved.",
        "Value of the work, including labor and materials.",
        "Contractor details.",
        "Final part of the Contractor Authorization form and the contractor's driver's license if representing a contractor without being linked to an AUTH record.",
        "Business information when work is performed for a business."),
    bullets("The scope of work may also require:",
        "Number of components to be installed.",
        "Number of commercial tenant spaces affected.",
        "Whether the work includes a stormwater control plan, alternate water system or underground plumbing.",
        "For restaurant work, count of kitchen drain and/or gas outlets.",
        "Serial numbers of any boilers being removed."),
    port_note("plumbing"),
    help_note(howto=False,phone=True)
],
"water-flow": [
    paragraph("Most applications for fire sprinkler, standpipe or site permits require water-flow information from the San Francisco Fire Department."),
    bullets("The request asks for:",
        "Project street address and nearby cross streets.",
        "Street from which the proposed sprinkler system will obtain water.",
        "Whether the hydrant to be tested is on private, federal or state property or streets.",
        "Your project role (owner, architect, designer or contractor).",
        "Project details including story count, occupancy classifications and building construction type."),
    paragraph("Allow at least ten business days for records analysis, plus no fewer than five additional business days for a field-flow test if needed or requested."),
    help_note(howto=False),
    paragraph("See ",anchor("SFFD Water Flow Information FAQs",WATERFAQ)," for guidance on water flow, fire flow and sprinkler design requirements."),
    heading("After you apply"),
    paragraph("Staff search existing records for an applicable field-flow test for the requested property."),
    paragraph("Where an applicable nearby test was performed within twelve months, staff analyze the data for the property and return the completed Water Flow Information Report in PermitSF."),
    paragraph("Where no suitable nearby test exists from that period, staff send payment instructions for the field-flow test. Following the test, the Water Flow Information Report appears in PermitSF.")
],
"fire-alarm": [
    bullets("For all projects, provide:",
        item("Building details including construction type, ",anchor("current use",USE),", and occupancy classification."),
        "Counts of initiating devices, notification equipment, control equipment and power supplies.",
        "Fire-alarm plans.",
        "Associated building permit numbers."),
    bullets("For new installations, also provide:",
        "Alarm-system coverage in square feet.",
        "Fire Alarm Control Units (FACU).",
        "Remote annunciator panels.",
        "Counts of detectors, strobes, speakers and other fixtures.",
        "Reference architectural drawings."),
    paragraph("Refer to ",anchor("SF Fire Administrative Bulletin 2.01",SFFD_BULLETIN)," for the detailed fire alarm and signaling submittal requirements."),
    help_note(),
    revision()
],
"fire-sprinkler": [
    bullets("The form asks for:",
        item("Building construction, ",anchor("current use",USE),", and occupancy classification."),
        "Sprinkler or suppression system plans.",
        "Associated building permit numbers.",
        item("A ",anchor("PUC fixture-count form",FIXTURE)," from the previous two months for work involving an underground combination water meter.")),
    bullets("For new or expanded sprinkler installations, also provide:",
        item("Data from the ",anchor("water-flow information report","/categories/1081/record-types/6471"),", including hydraulic calculations."),
        "Sprinkler-system coverage in square feet.",
        "Number of sprinkler heads.",
        "Standpipes.",
        "Fire pumps.",
        "Underground water supply.",
        "Street mains supplying the system."),
    paragraph("Monitoring a sprinkler system with a fire alarm panel requires a separate ",anchor("fire alarm permit",ALARM),"."),
    help_note(),
    revision()
],
"event-intake": [
    paragraph("Use this intake to identify permits that may be required for an event. It provides information and guidance rather than an issued permit."),
    paragraph("Once the intake has been reviewed, you will receive links to the application forms. Apply separately with each department; departments may ask about event activities and communicate additional requirements."),
    paragraph("After the department applications have been submitted, you can look up their status through your PermitSF account."),
    framed(("For events in city parks or other Recreation and Park Department locations, ",
            anchor("apply on the RecPark website",PARKS),". This intake can still help identify permit requirements.",))
],
}

label_changes = {
 "Synthetic contractor reference":"Contractor business name or reference",
 "Synthetic plan reference":"Plan attachment reference",
 "Synthetic approval or plan reference":"Approval or plan reference",
 "Synthetic alarm plan reference":"Fire alarm plan attachment reference",
 "Synthetic sprinkler plan reference":"Fire sprinkler plan attachment reference",
 "Local contractor reference":"Contractor license reference",
 "Local agent email":"Authorized agent email",
 "Local organizer reference":"Organizer reference",
 "Related local record number (if any)":"Related record number (if any)",
 "Related local building record":"Associated building permit number",
 "Associated local permit number (if any)":"Associated permit number (if any)",
 "SolarAPP+ or local approval reference":"SolarAPP+ approval reference",
}
hints = {
 "Use a scenario ID, not a real business registration or license.":"Business name or registration reference.",
 "Use a fictional document label, not an actual ID document.":"Reference of the supporting authorization document.",
 "Use a fictional number.":"",
 "Local example only.":"",
 "Use a fictional contact.":"",
 "Use a .test address only.":"",
 "Attach a fictional document if relevant.":"Reference of the applicable approval.",
 "Use a test plan label; no actual plans or attachments are collected.":"Reference of a PDF plan attachment.",
 "Use an example floor or area.":"",
 "Optional local scenario reference, not a real document.":"If applicable.",
 "Use test metadata only; no actual approvals or attachments.":"Reference of the approval document or plan.",
 "Fictional example only.":"",
 "Optional local scenario reference.":"If applicable.",
 "Specify an example cross street.":"",
 "Use an example plan label instead of uploading an actual file.":"Reference of the submitted plan attachment.",
 "Enter a date after the current scenario date.":"Select a future event date.",
}
department_guidance = {
 "dbi": [paragraph("The Department of Building Inspection approves construction plans, issues permits and checks building safety and compliance with building and housing codes."),
         paragraph("If you do not find the permit you need here, visit the ",anchor("building permit page",BUILDING),". More permit types are being added to PermitSF.")],
 "electrical": [paragraph("New wiring, alterations, extensions or additions to an existing electrical installation require a permit. For exemptions, see ",anchor("San Francisco Electrical Code § 89.121",ELECTRICAL_CODE),"."),
                paragraph("The contractor generally needs a C7, C10, C46, D28, D34, B or A license. The scope of an electrical permit may be restricted according to the license held.")],
 "plumbing": [paragraph("A permit is required before cutting or replacing pipes that carry water, gas, heated air or cooled air, particularly pipes concealed in walls or underground. See the exemptions in ",anchor("San Francisco Plumbing Code § 104.2",PLUMBING_CODE),"."),
              paragraph("The contractor generally needs a C4, C16, C20, C36, C54, D34, B or A license; its classification may restrict the permitted scope.")],
 "fire": [paragraph("The San Francisco Fire Department protects residents from fires, accidents, natural disasters and incidents involving hazardous materials."),
          paragraph("It issues permits to install and replace fire alarm and suppression systems."),
          paragraph("If the permit you need is not yet available here, consult the ",anchor("Fire Department permit page","https://sf-fire.org/contact-us/permits"),". Additional permits are being moved to PermitSF.")],
 "events": [paragraph("Events bring life to San Francisco's streets and neighborhoods. Plan your event with the City to ensure it is enjoyable and safe."),
            paragraph("If the permit you are looking for is not available here, see the City's ",anchor("event permitting information",EVENTS),". Other permits are being added to PermitSF.")]
}
service_summaries = {
 "contractor-authorization":"Contractors who hold a license can add agents or signatories to simplify the permitting process.",
 "doors-siding-windows":"Replace doors, siding, and windows in kind without altering existing wall openings.",
 "reroofing":"Install, repair or remove roof coverings on residential and commercial buildings.",
 "sign-awning":"Install a sign or awning, make substantial repairs, move an existing one or legalize existing work.",
 "kitchen-bath":"Renovate or replace kitchen or bathroom fixtures without moving walls in R-3 single-family homes or units within R-2 apartment buildings.",
 "electrical-standard":"For no-plan electrical installations with a property address, including work in buildings.",
 "solar-storage":"Install photovoltaic panels or energy storage on an existing building, including SolarAPP+ projects.",
 "electrical-non-addressed":"Electrical installations without a building or address such as utility poles, bus stops, advertising kiosks and wireless facilities.",
 "plumbing-mechanical":"Cut into or replace pipes carrying water, gas, warm air or cool air.",
 "water-flow":"Request hydrant water flow data needed for most sprinkler, standpipe and site permits.",
 "fire-alarm":"Install, upgrade, replace or reconfigure alarm systems.",
 "fire-sprinkler":"Install, replace or reconfigure sprinklers and other automatic extinguishing systems.",
 "event-intake":"Find out which approvals are needed for your event."
}
catalog = json.loads(catalog_file.read_text())
ids = set()
for dept in catalog:
    dept["guidance"] = department_guidance[dept["id"]]
    for service in dept["services"]:
        key = service["id"]
        ids.add(key)
        service["guidance"] = guidance[key]
        service["summary"] = service_summaries[key]
        for field in service["fields"]:
            field["label"] = label_changes.get(field["label"], field["label"])
            field["hint"] = hints.get(field["hint"], field["hint"])
assert ids == set(guidance), (ids, set(guidance))
catalog_file.write_text(json.dumps(catalog, indent=2, ensure_ascii=False) + "\n")
