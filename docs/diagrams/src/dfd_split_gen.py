import subprocess
ENT={"P":("ผู้ปกครอง","#EEEDFE","#534AB7"),"K":("เด็ก","#E1F5EE","#0F6E56"),"A":("ผู้ดูแลระบบ","#FAEEDA","#854F0B")}
PROC={1:"จัดการบัญชี\\nและโปรไฟล์",2:"เชื่อมสองจอ",3:"เล่นนิทาน\\nและหยุดจอ",4:"ยืนยันภารกิจ\\nและปลดล็อก",5:"จับเวลาใช้จอ",6:"สรุปการใช้งาน",7:"จัดการเนื้อหา"}
PN={1:"จัดการบัญชีและโปรไฟล์",2:"เชื่อมสองจอ",3:"เล่นนิทานและหยุดจอ",4:"ยืนยันภารกิจและปลดล็อก",5:"จับเวลาใช้จอ",6:"สรุปการใช้งาน",7:"จัดการเนื้อหา"}
ST={"d1":"D1|parents","d2":"D2|child_profiles","d3":"D3|rooms","d4":"D4|screen_sessions","d5":"D5|stories / story_parts","d6":"D6|missions","d7":"D7|mission_logs"}
E=[("P",1,"ข้อมูลบัญชี โปรไฟล์ลูก\\nเวลาใช้จอต่อรอบ"),(1,"d1","ข้อมูลบัญชี"),(1,"d2","โปรไฟล์ลูก"),
("P",2,"รหัสห้อง"),(2,"d3","ห้อง"),("d2",2,"โปรไฟล์ลูก"),
("P",3,"นิทานที่เลือก"),("K",3,"นิทานที่เลือก"),("d5",3,"ภาพ เสียง ตอน"),("d6",3,"ภารกิจ"),(3,"K","ภาพ เสียง ภารกิจ"),(3,4,"ภารกิจที่ต้องตรวจ"),
(4,"P","ภารกิจที่ต้องตรวจ"),("P",4,"การยืนยันภารกิจ"),(4,"d7","ผลภารกิจ"),(4,3,"ปลดล็อกตอนต่อไป"),
("d2",5,"เวลาต่อรอบ"),(5,"d4","รอบการใช้งาน"),(5,"K","คำชวนพัก"),
("d4",6,"รอบการใช้งาน"),("d7",6,"ผลภารกิจ"),(6,"P","สรุปเวลาใช้จอ\\nและภารกิจ"),
("A",7,"นิทาน ภาพ เสียง\\nภารกิจ"),(7,"d5","นิทาน ตอน ภาพ เสียง"),(7,"d6","ภารกิจ"),(7,"A","รายการนิทาน\\nและภารกิจ")]
def nid(x): return f"p{x}" if isinstance(x,int) else x
def node(x):
    if isinstance(x,int): return f'p{x} [shape=box, style="rounded,filled", fillcolor="#E6F1FB", color="#185FA5", label="{x}.0\\n{PROC[x]}", width=2.0, height=0.8, fontsize=14];'
    if x in ENT: n,f,c=ENT[x]; return f'{x} [shape=box, style=filled, fillcolor="{f}", color="{c}", label="{n}", width=1.4, height=0.7, fontsize=14];'
    return f'{x} [shape=record, style=filled, fillcolor="#F1EFE8", color="#5F5E5A", label="{ST[x]}", fontsize=13];'
def render(name,title,edges,rankdir,ranksep,nodesep,dpi):
    nodes=[]
    for a,b,_ in edges:
        for x in (a,b):
            if x not in nodes: nodes.append(x)
    L=[f'digraph G {{ graph [rankdir={rankdir}, fontname="Sarabun", fontsize=18, pad=0.3, nodesep={nodesep}, ranksep={ranksep}, label="{title}", labelloc=t]; node [fontname="Sarabun"]; edge [fontname="Sarabun", fontsize=12, color="#444444"];']
    L+=[node(x) for x in nodes]+[f'{nid(a)} -> {nid(b)} [label="{l}"];' for a,b,l in edges]+["}"]
    open(name+".dot","w").write("\n".join(L))
    subprocess.run(["dot","-Tpng",f"-Gdpi={dpi}",name+".dot","-o",name+".png"],check=True)
for p in PN:
    render(f"dfd_p{p}",f"DFD Level 0 กระบวนการที่ {p} {PN[p]}",[e for e in E if p in (e[0],e[1])],"LR",1.3,0.5,140)
render("dfd_level0","DFD Level 0: แอปนิทานหยุดจอ",E,"TB",0.9,0.5,130)
