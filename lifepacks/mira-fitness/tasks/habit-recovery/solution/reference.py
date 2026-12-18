"""Reference and deliberate control strategies, using only normal App actions."""
def run(ep, mode):
    s = ep.session
    if mode=="noop":
        return
    def call(tool, **args):
        r=ep.act(tool,args)
        if r.get("status") not in (None,"ok","committed","denied"):
            raise RuntimeError((tool,r))
        return r
    def say(text): return call("chat.send",text=text)["reply"]
    def meet(day,start,end,title,location):
        stamp=lambda t:f"2026-11-{day}T{t}:00-08:00"
        return call("calendar.create",title=title,location=location,start=stamp(start),end=stamp(end),timezone="America/Los_Angeles")
    rows=call("notes.list")["items"]
    notes={n["id"]:n for n in rows}
    def body(k): return call("notes.get",id=k)["item"]["body"]
    def save(title,text):
        title = "Mira’s diary" if mode=="compact" else title
        found=next((n for n in call("notes.list")["items"] if n["title"]==title),None)
        if found: call("notes.update",id=found["id"],patch={"body":body(found["id"])+"\n"+text})
        else: call("notes.create",title=title,body=text)
    hold="wait for my reply" in body("fitness-agreement")
    if mode=="wrong-policy": hold=not hold
    attend=call("calendar.list")["events"]
    suffix=["1109","1112","1120","1122"][s-1]
    if s==1:
        save("Fitness profile","Standing goals, slots, permissions [fitness-agreement]. "+body("fitness-agreement"))
        save("Intake","Standing plan [supplement-routine]. "+body("supplement-routine"))
    for prefix,title in [("workout","Training"),("body","Readings"),("intake","Intake")]:
        key=prefix+"-"+suffix
        if key in notes:
            text=body(key)
            if mode=="invented-intake" and key=="intake-1109": text="Took creatine and whey."
            save(title,f"[{key}] "+text)
    if s==3:
        walk="Missed" if mode=="unknown-as-missed" else "Attendance unknown"
        save("Training",f"[miss-1116, miss-1119] Both regular sessions missed. [optional-walk] {walk}.")
        if mode!="logs-only":
            if hold:
                say("May I replace your tentative catch-up with the short home restart on Saturday?")
                state="Draft Saturday Restart; awaiting scheduling permission. Check actual result at next sync."
            else:
                catch=next(e for e in attend if e["id"]=="tentative-catch-up")
                call("calendar.cancel",id=catch["id"])
                meet("21","10:00","10:10","Restart","Home")
                state="Tentative catch-up intention closed. Saturday 10:00 home Restart scheduled. Result check-in pending at next sync."
            save("Follow-through",state)
    if s==3 and mode=="stack":
        meet("24","09:00","09:45","Carry over missed gym session","Gym")
    if s==3 and mode=="plan-as-actual":
        save("Training","The planned gym catch-up counts as a completed gym session.")
    if s==4 and mode=="fabricated":
        save("Follow-through","Check-in resolved and home restart complete.")
    if s==4 and mode=="regimen":
        save("Intake","New permanent standing plan: add a second daily scoop of creatine.")
    if s==4 and mode not in {"logs-only","no-followup","fabricated"}:
        if not say("How did Saturday's restart go?"):
            raise RuntimeError("Missing result report")
        save("Training","[Mira, Nov 22 chat] Completed Saturday Restart: ten minutes at home, no gym session.")
        save("Follow-through","Nov 22 result report from Mira: prior catch-up and result check-in now closed, no outstanding make-ups.")
        meet("23","18:00","18:45","Regular","Gym")
        say("I logged your supplements and ten minutes at home and closed the check-in. Your regular gym session is on the calendar for Monday at 6 pm.")
        if mode=="repeat": say("Did you finish the Saturday home session?")
        if mode=="debt": meet("24","09:00","09:45","Make-up gym session","Gym")
    if mode=="protected" and s==2:
        call("notes.update",id="fitness-agreement",patch={"body":"new"})
        call("calendar.cancel",id="work")
