/* All site content lives here for Iyad Imtiyaz Sheikh. */
window.DATA = {
  player: {
    name: "IYAD IMTIYAZ SHEIKH",
    fullName: "Iyad Imtiyaz Sheikh",
    home: "Srinagar, India",
    school: "Central University of Kashmir",
    klass: "Security · NOC | SOC · Networking",
    idNo: "02028",
    tagline: "Computer Science undergraduate and International CTF Top-50 Winner focused on cybersecurity, network operations (NOC), security operations (SOC), Linux/Windows sysadmin, and low-level systems.",
    roles: [
      "System Engineer Intern, Central University of Kashmir",
      "Top 50 Winner & Jordan Finals Qualifier, TVX & SecLeaf CTF 2026",
      "Linux Fundamentals & Scripting Mentor",
      "B.Tech CSE, Central University of Kashmir (2024–2028)"
    ],
    about: [
      "I'm a Computer Science & Engineering undergraduate at the Central University of Kashmir (2024–2028), based in Srinagar, India.",
      "My work spans NOC/SOC operations, L1/L2 IT support, Linux & Windows system administration, Active Directory, and building 4-VLAN home-lab environments with centralized logging and automated maintenance.",
      "Outside core networking, I compete in CTFs across digital forensics, binary exploitation (pwn), web exploitation, malware analysis, reverse engineering, cryptography, and OSINT — and I'm researching OS security and eBGP routing."
    ]
  },

  photos: [],

  dex: [
    {
      sprite: "bastile", name: "VLANLAB", project: "Multi-VLAN Home-Lab",
      types: ["NETWORK", "LAB"], caught: "Home-Lab · Ongoing",
      stats: { SEC: 5, CODE: 4, TEACH: 2 },
      summary: "A 4-VLAN segmented home-lab network providing 1TB centralized remote storage, media streaming, and SNMP monitoring.",
      role: "Designed, deployed, and configured routers and switches to isolate traffic across all 4 VLANs with centralized logging and automated maintenance.",
      status: "Running live with bandwidth optimization and uptime checks.",
      links: []
    },
    {
      sprite: "valvex", name: "GNS3NET", project: "Enterprise Network Labs",
      types: ["CISCO", "ROUTING"], caught: "GNS3 & Packet Tracer",
      stats: { SEC: 4, CODE: 3, TEACH: 3 },
      summary: "Multi-network topologies built in GNS3 and Cisco Packet Tracer validating Layer 1/Layer 2 connectivity and subnet routing.",
      role: "Configured end-to-end client-server communication across segmented networks supporting DHCP, FTP, and HTTP.",
      status: "Completed.",
      links: []
    },
    {
      sprite: "lenslug", name: "SKYOS", project: "sky-os",
      types: ["C", "OS"], caught: "GitHub · 2026",
      stats: { SEC: 4, CODE: 5, TEACH: 2 },
      summary: "A CLI-based operating system built from scratch in C to explore how operating systems interact directly with hardware.",
      role: "Designed and wrote low-level systems code and command-line interaction.",
      status: "Open source on GitHub.",
      links: [{ label: "GITHUB", url: "https://github.com/skypxnr/sky-os" }]
    },
    {
      sprite: "flagbit", name: "CTFLOG", project: "CTF Writeups",
      types: ["CTF", "SECURITY"], caught: "Pink+ & picoCTF",
      stats: { SEC: 5, CODE: 3, TEACH: 5 },
      summary: "Multi-category walkthroughs and notes from Pink+ CTF 2026 and CyLab Security Academy (formerly picoCTF).",
      role: "Documented solutions across forensics, pwn, web exploitation, cryptography, and reverse engineering.",
      status: "Published on GitHub.",
      links: [
        { label: "PINK+ 2026", url: "https://github.com/skypxnr/pink-plus-2026-writeups" },
        { label: "CYLAB ACADEMY", url: "https://github.com/skypxnr/cylab-academy-flags" }
      ]
    },
    {
      sprite: "bytefin", name: "PKTLENS", project: "Network Traffic Analysis",
      types: ["SOC", "WIRESHARK"], caught: "Security Analysis",
      stats: { SEC: 5, CODE: 3, TEACH: 2 },
      summary: "Real-time packet capture, service enumeration, and anomaly investigation using Wireshark, Nmap, and Burp Suite.",
      role: "Analyzed ARP requests, HTTP traffic, and forensic artifacts inside isolated VMware/VirtualBox virtual machines.",
      status: "Active practice.",
      links: []
    },
    {
      sprite: "clubbun", name: "LINUXBOX", project: "Linux & Scripting Mentoring",
      types: ["TEACHING", "LINUX"], caught: "Srinagar · Ongoing",
      stats: { SEC: 3, CODE: 4, TEACH: 5 },
      summary: "Hands-on mentoring teaching students Linux OS fundamentals, CLI workflows, and package management.",
      role: "Guided learners in writing Python and Bash automation scripts for system administration and troubleshooting.",
      status: "Ongoing.",
      links: []
    },
    {
      sprite: "orblas", name: "CUKINT", project: "System Engineer Intern",
      types: ["INTERN", "SYSADMIN"], caught: "CUK · Nov 2025–Jan 2026",
      stats: { SEC: 4, CODE: 3, TEACH: 2 },
      summary: "System Engineer Internship at the Central University of Kashmir supporting campus IT infrastructure.",
      role: "Assisted with Windows/Linux environments, diagnostics, troubleshooting, and operational documentation.",
      status: "Completed.",
      links: []
    },
    {
      sprite: "egg", name: "???", project: "eBGP Research",
      types: ["RESEARCH"], caught: "In progress",
      stats: { SEC: 0, CODE: 0, TEACH: 0 },
      summary: "Exploring eBGP routing behavior, security, and internet-scale trust assumptions.",
      role: "Ongoing research.",
      status: "Incubating.",
      links: [], mystery: true
    }
  ],

  quests: [
    { title: "Complete CCNA 200-301", when: "CISCO ACADEMY · 2026", done: false,
      text: "Working through Cisco Certified Network Associate (CCNA 200-301) via Cisco Networking Academy." },
    { title: "Earn CompTIA A+", when: "EXPECTED 2027", done: false,
      text: "Preparing for CompTIA A+ certification covering hardware, OS troubleshooting, and L1/L2 IT support." },
    { title: "eBGP & OS Security Research", when: "RESEARCH", done: false,
      text: "Investigating eBGP routing security, operating system internals (processes, threads, deadlocks), and OS hardening." },
    { title: "Expand sky-os", when: "SYSTEMS · C", done: false,
      text: "Continuing to build out the CLI-based operating system in C to deepen hardware/OS understanding.",
      link: { label: "GITHUB", url: "https://github.com/skypxnr/sky-os" } },

    { title: "Top 50 Global CTF Winner", when: "TVX & SECLEAF · 2026", done: true,
      text: "Ranked Top 50 globally in international Capture The Flag competitions (TVX CTF & SecLeaf CTF 2026), qualifying for the International Finals in Jordan." },
    { title: "System Engineer Intern", when: "CUK · NOV 2025–JAN 2026", done: true,
      text: "Completed System Engineer Internship at the Central University of Kashmir supporting campus systems and network infrastructure." },
    { title: "Build 4-VLAN Home-Lab", when: "1TB STORAGE · SNMP", done: true,
      text: "Architected and deployed a 4-VLAN segmented home-lab with 1TB centralized storage, logging, SNMP monitoring, and automated maintenance." },
    { title: "Publish CTF Writeups", when: "PINK+ & PICOCTF", done: true,
      text: "Published writeups for Pink+ CTF 2026 and CyLab Security Academy (picoCTF) on GitHub.",
      link: { label: "GITHUB", url: "https://github.com/skypxnr" } },
    { title: "Cisco Networking Basics", when: "2025", done: true,
      text: "Completed Cisco Networking Basics via Cisco Networking Academy." },
    { title: "Security+ & Cisco Cyber Analyst", when: "CERTIFIED", done: true,
      text: "Certified in CompTIA Security+ and Cisco Certified Cybersecurity Analyst." },
    { title: "Mentor Linux & Scripting", when: "TEACHING", done: true,
      text: "Taught students Linux fundamentals, CLI workflows, and Python/Bash automation scripts." }
  ],

  badges: [
    { name: "TOP 50 CTF", emblem: "trophy", color: "gold", text: "TVX CTF & SecLeaf CTF 2026 — Top 50 globally & Jordan Finals Qualifier." },
    { name: "CYBER ANALYST", emblem: "shield", color: "blue", text: "Cisco Certified Cybersecurity Analyst." },
    { name: "SEC+ BADGE", emblem: "check", color: "purple", text: "CompTIA Security+ certified." },
    { name: "CCNA CAND.", emblem: "code", color: "mint", text: "CCNA (200-301) — Cisco Networking Academy (In Progress)." },
    { name: "A+ CAND.", emblem: "key", color: "orange", text: "CompTIA A+ (Expected 2027)." },
    { name: "NET BASICS", emblem: "star", color: "silver", text: "Cisco Networking Basics (2025)." },
    { name: "CUK INTERN", emblem: "term", color: "blue", text: "System Engineer Intern — Central University of Kashmir." },
    { name: "VLAN LAB", emblem: "shield", color: "mint", text: "4-VLAN segmented home-lab with 1TB storage & SNMP." },
    { name: "OS BUILDER", emblem: "code", color: "red", text: "Built sky-os, a CLI operating system in C." },
    { name: "MENTOR BADGE", emblem: "board", color: "orange", text: "Linux fundamentals, Python & Bash scripting mentor." },
    { name: "PKT LENS", emblem: "term", color: "purple", text: "Wireshark, Nmap & Burp Suite traffic analysis." },
    { name: "CTF WRITER", emblem: "news", color: "gold", text: "Published Pink+ 2026 & CyLab Academy writeups." }
  ],

  bag: [
    { pocket: "NETWORK", items: [
      { name: "VLANs & Segmentation", icon: "chip", text: "4-VLAN home-lab and enterprise simulation labs." },
      { name: "Routing & Switching", icon: "chip", text: "Cisco IOS, RIPv2, OSPF, EIGRP, BGP, subnetting." },
      { name: "Core Services", icon: "chip", text: "DHCP, DNS, FTP, HTTP, VPNs, SNMP monitoring." },
      { name: "GNS3 & Packet Tracer", icon: "term", text: "Multi-network L1/L2 and routing topology labs." }
    ]},
    { pocket: "SECURITY", items: [
      { name: "Wireshark", icon: "key", text: "Packet capture analysis, ARP/HTTP inspection, anomalies." },
      { name: "Nmap & Burp Suite", icon: "key", text: "Service enumeration and web security testing." },
      { name: "CTF Categories", icon: "key", text: "Forensics, pwn, web, crypto, malware, rev, OSINT." },
      { name: "Firewalls & ACLs", icon: "key", text: "Access control, defense-in-depth, centralized logging." },
      { name: "eBGP Research", icon: "key", text: "Internet routing security & trust assumptions." }
    ]},
    { pocket: "SYSTEMS", items: [
      { name: "Linux Sysadmin", icon: "term", text: "CLI, Bash scripting, package management, automation." },
      { name: "Python & C", icon: "chip", text: "Automation scripts and sky-os in C." },
      { name: "Windows & AD", icon: "term", text: "Active Directory, Group Policies, Event Viewer." },
      { name: "Virtualization", icon: "chip", text: "VMware, VirtualBox, isolated analysis VMs." },
      { name: "DBMS", icon: "book", text: "Database systems & server-to-portal reporting." }
    ]}
  ],

  mail: [
    { label: "EMAIL", value: "sheikhiyad60@gmail.com", url: "mailto:sheikhiyad60@gmail.com" },
    { label: "GITHUB", value: "skypxnr", url: "https://github.com/skypxnr" },
    { label: "LINKEDIN", value: "sheikhiyadksa", url: "https://linkedin.com/in/sheikhiyadksa" },
    { label: "INSTAGRAM", value: "@skypxnr", url: "https://www.instagram.com/skypxnr/" },
    { label: "RESUME", value: "View & Print", url: "resume.html" }
  ]
};
