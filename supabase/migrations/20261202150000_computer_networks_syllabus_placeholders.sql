-- Official BCA25-303 Computer Networks syllabus structure.
-- Existing lesson content is preserved; missing syllabus topics are added as editable placeholders.
do $$
declare
  sid uuid := 'edeafeea-a8b6-4ba8-83ad-e7a923dd6dc1';
  u1 uuid; u2 uuid; u3 uuid; u4 uuid;
begin
  select id into u1 from public.units where subject_id=sid and unit_number=1;
  select id into u2 from public.units where subject_id=sid and unit_number=2;
  select id into u3 from public.units where subject_id=sid and unit_number=3;
  select id into u4 from public.units where subject_id=sid and unit_number=4;

  update public.units set title='Data Communications and Networks', display_order=1 where id=u1;
  update public.units set title='Reference Models and Data Link Layer', display_order=2 where id=u2;
  update public.units set title='MAC Sublayer and Network Layer', display_order=3 where id=u3;
  update public.units set title='Transport, Session, Presentation and Application Layers', display_order=4 where id=u4;

  update public.lessons set title='1.1 Data Communication Concepts', slug='1-1-data-communication-concepts', display_order=1, is_published=true, updated_at=now()
   where id='49e95ffc-dd45-4c31-a023-023ee6b7ada0';
  update public.lessons set title='1.2 Analog and Digital Transmission', slug='1-2-analog-and-digital-transmission', display_order=2, updated_at=now()
   where id='c424f991-b964-45a6-8c60-92c08e7f3c23';
  update public.lessons set title='1.3 Modem, Parallel and Serial Transmission', slug='1-3-modem-parallel-serial-transmission', display_order=3, updated_at=now()
   where id='82e78370-e440-4010-983a-80cac4aa1b4b';
  update public.lessons set title='2.1 Network Reference Models', slug='2-1-network-reference-models', display_order=1, updated_at=now()
   where id='2b239212-f543-46f4-848a-8556ae3a0153';
  update public.lessons set title='3.1 MAC Sublayer', slug='3-1-mac-sublayer', display_order=1, updated_at=now()
   where id='1681428d-a427-4091-b8cc-8fb37f8e5f4a';
  update public.lessons set title='4.1 Transport Layer', slug='4-1-transport-layer', display_order=1, updated_at=now()
   where id='01e65fb5-0931-42b3-a766-8b8f4b30de4a';

  insert into public.lessons(subject_id,unit_id,title,slug,summary,content_md,difficulty,display_order,is_published,source_note)
  select sid,v.unit_id,v.title,v.slug,'Syllabus placeholder — add teaching notes here.',v.content_md,'beginner',v.display_order,true,'Official BCA25-303 syllabus structure'
  from (values
   (u1,'1.4 Modes of Communication','1-4-modes-of-communication',4,E'### 1.4.1 Simplex\n\n### 1.4.2 Half Duplex\n\n### 1.4.3 Full Duplex'),
   (u1,'1.5 Types of Networks','1-5-types-of-networks',5,E'### 1.5.1 Local Area Network (LAN)\n\n### 1.5.2 Metropolitan Area Network (MAN)\n\n### 1.5.3 Wide Area Network (WAN)'),
   (u1,'1.6 Network Topologies','1-6-network-topologies',6,E'### 1.6.1 Bus Topology\n\n### 1.6.2 Star Topology\n\n### 1.6.3 Ring Topology\n\n### 1.6.4 Mesh Topology\n\n### 1.6.5 Tree Topology\n\n### 1.6.6 Hybrid Topology'),
   (u1,'1.7 Communication Channels','1-7-communication-channels',7,E'### 1.7.1 Telephone Lines\n\n### 1.7.2 Leased Lines\n\n### 1.7.3 Switched Lines\n\n### 1.7.4 Coaxial Cable: Baseband and Broadband\n\n### 1.7.5 Optical Fibre Transmission'),
   (u1,'1.8 Communication Switching Techniques','1-8-communication-switching-techniques',8,E'### 1.8.1 Circuit Switching\n\n### 1.8.2 Message Switching\n\n### 1.8.3 Packet Switching'),
   (u2,'2.2 Transmission Impairments','2-2-transmission-impairments',2,E'### 2.2.1 Attenuation\n\n### 2.2.2 Distortion\n\n### 2.2.3 Noise'),
   (u2,'2.3 Multiplexing','2-3-multiplexing',3,E'### 2.3.1 Frequency Division Multiplexing (FDM)\n\n### 2.3.2 Time Division Multiplexing (TDM)\n\n### 2.3.3 Wavelength Division Multiplexing (WDM)'),
   (u2,'2.4 Data Link Layer Design Issues','2-4-data-link-layer-design-issues',4,E'### 2.4.1 Services Provided to the Network Layer\n\n### 2.4.2 Framing\n\n### 2.4.3 Error Control: Detection and Correction\n\n### 2.4.4 Flow Control\n\n### 2.4.5 Data Link Layer in the Internet: SLIP and PPP'),
   (u3,'3.2 Network Layer','3-2-network-layer',2,E'### 3.2.1 Network Layer Design Issues\n\n### 3.2.2 Routing Algorithms\n\n### 3.2.3 Optimality Principle\n\n### 3.2.4 Shortest Path Routing\n\n### 3.2.5 Congestion Control Policies\n\n### 3.2.6 Leaky Bucket Algorithm\n\n### 3.2.7 Token Bucket Algorithm\n\n### 3.2.8 Concept of Internetworking'),
   (u4,'4.2 Session, Presentation and Application Layers','4-2-session-presentation-application-layers',2,E'### 4.2.1 Session Layer Design Issues\n\n### 4.2.2 Remote Procedure Call (RPC)\n\n### 4.2.3 Presentation Layer Design Issues\n\n### 4.2.4 Data Compression Techniques\n\n### 4.2.5 Cryptography\n\n### 4.2.6 Distributed Applications: Client/Server, Peer-to-Peer and Cloud\n\n### 4.2.7 World Wide Web (WWW)\n\n### 4.2.8 Domain Name System (DNS)\n\n### 4.2.9 E-mail\n\n### 4.2.10 File Transfer Protocol (FTP)\n\n### 4.2.11 HTTP as an Application Layer Protocol')
  ) as v(unit_id,title,slug,display_order,content_md)
  where v.unit_id is not null
    and not exists(select 1 from public.lessons l where l.subject_id=sid and l.slug=v.slug);
end $$;
