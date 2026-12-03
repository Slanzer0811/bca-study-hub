update public.lessons
set content_md = rtrim(content_md) || E'\n\n### 2.1.1 OSI Reference Model\n\n### 2.1.2 TCP/IP Reference Model\n\n### 2.1.3 Comparison of OSI and TCP/IP Models\n',
    updated_at=now()
where slug='2-1-network-reference-models' and content_md not like '%### 2.1.%';
update public.lessons
set content_md = rtrim(content_md) || E'\n\n### 3.1.1 CSMA/CD and CSMA/CA\n\n### 3.1.2 IEEE 802.3 Ethernet and Gigabit Ethernet\n\n### 3.1.3 IEEE 802.4 Token Bus\n\n### 3.1.4 IEEE 802.5 Token Ring\n',
    updated_at=now()
where slug='3-1-mac-sublayer' and content_md not like '%### 3.1.%';
update public.lessons
set content_md = rtrim(content_md) || E'\n\n### 4.1.1 Transport Layer Design Issues\n\n### 4.1.2 Addressing and Ports\n\n### 4.1.3 Connection Establishment and Release\n\n### 4.1.4 Flow Control and Buffering\n\n### 4.1.5 TCP Protocol\n\n### 4.1.6 UDP Protocol\n',
    updated_at=now()
where slug='4-1-transport-layer' and content_md not like '%### 4.1.%';