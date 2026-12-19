// Derived spectral measurements, CC BY 4.0. No PCM or playable samples.
// Wilkins, Seetharaman, Wahl & Pardo (2018), VocalSet: A Singing Voice Dataset.
// https://doi.org/10.5281/zenodo.1442513 | https://creativecommons.org/licenses/by/4.0/
// Original WAVs via https://github.com/mblackman/vocalset-vowel-voicebanks/tree/main/source/vocalset
// Changes: harmonic analysis, time/level normalization and logarithmic quantization.
// Twelve soloists carry 64 spectra with relative phases and simultaneous
// pitch, level and aspiration. Other singers use eight spectra and a phase
// reference for EACH register of EACH vowel. No decoding on note start.
// The optional trace stores 253 pitch, power and spectral tilt triples
// at quarter-frame intervals. All source analysis happens offline.
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const codes = s => Uint8Array.from(s, c => alphabet.indexOf(c));
const attenuation = Float32Array.from({length:64}, (_,i) => 10 ** (-i/20));
function register(hz, amplitude, phase, gestures, trace) {
  const count = gestures ? 64 : 8;
  return {hz, count, n:amplitude.length/count,
    amp:Float32Array.from(amplitude, c=>attenuation[alphabet.indexOf(c)]),
    phase:codes(phase), trace:trace ? codes(trace) : null, motion:gestures ? codes(gestures) : null};
}
export const profiles = [
  // m8
  {lead:true, vowels:[
    [ // a
      register(129.4,
        'IJLMFKQLRZkfffeabilppkutvx2w558/////////////IKKNFKRLOYjfggeaXhkoplouyxvts0274///////////IKKLFKOMQbleffdZWfhllfnoo3qlr02599//////////JKKJFPMJVboi' +
        'ggeaWhimkgkoo7vqz56699//////////JKKJFRMJWcoijjgdYhjmlfkqq6uw3+7/////////////KKLHFWLKXcpijghcXhhnhbfkvzsp6799////////////LLLHEVLLadpigfdaTegigWcl' +
        '0rmj2557998/////////KLKHFUKMaeojghfcUdihiVdp1vgkw++/////////////KKKGGXJOcfnjhggaYdhibUguxreow///////////////LKMFFmJQcgllejdeVeefUUm2xhgjx5///8//' +
        '///9////NLPCJQMQejmjoijXaahYRm9woeqq5///////////////PMRCLPRQikojljgZXceYQl5vjhkoz///////////////PMRCKPTQhlnjjieYXdfZQl7yldnl18//////////////NMQD' +
        'HTLOfgpipgfXWZeZQe7rmfklv5///+//////////OMQDJQNPejmkmheVXbeYQk5smdnkz7//////////////PLRCLPNPellkmhgUZbgXTm7qncply8//////////////PMRCKQNPekljlhgV' +
        'XbeYSj7rndmlw7//////////////NMQDHUJOeinjlheXVaeZSc6rrfpmv6////////8/////PMQCMNPRhnkjhgeUYbeVWm2zihmny+///////7//////OMRCKQMQgmkjkhgVYbeWUm5uldql' +
        '09///////+//////OMRCISOOgjmhjhgZVbcaRd5qljiqp6////////8/////NMRDHSMOginhlghXVacZRc1pnejmq4///////+5/////OMRCJQOOfkkhihfWWbbYSi3phghmr6///////87/' +
        '////OMRCJQPPdliighdWWcbYSixvmfljv2///////9//////OMRCIQPPdmjjghdWVbcZSfwtpemku5///////+8/////NMQEGTKPeinhlggXUYbXRYsusckhr2///////20/////NMQEGTJR' +
        'djmhjghYUYcWRZutqdmjt3///////44/////OMRCIPNSfmjiihgXVacXTivslglmv4///////8//////NMREHTJRdklijihaSYaXSYurmfkkq2///////64/////NMQEGRJSdklhkhiZSXbW' +
        'SYvqndkjq3///////42/////OMRDIQMSfmkijhhYTZbXTfwplcljt1///////77/////OMQCJPLSenjjjhgXUZbWVkyskekkv6///////79/////OMRCJPMSemkijgfVVZbWWixrkdojx4//' +
        '/////5//////NMRDHRLQdkkhjhfXTYbXScvqmekjr3///////24/////NMQFGYIQajlijgfYSYbXSXtuqfjjp19//////31/////NMQFFXIPaimijgfXSYbXSYtvufikq28//////30/////' +
        'NMRDHRKQckjhjhfVWacXUjzrldjkv5///////19/////OMQDJQKRdmjikgfTYacWXm1rjdklx6///////1//////OMRCJQKRdmjikhfUXacXWm0rkdklx7///////3//////OMRDIQLQblji' +
        'jieWVaaXThwumeiju4///////4//////OMRDIQLQdljikhfVWabYUhzqneklv6///////5//////OMRDIQKQdlkhkgfUXacXVj1pmdmjw5///////3//////OMREGSKPcjmhjfeVUYcYRZvr' +
        'pgjkr3///////86/////NMQEGRLOcklhjgeVUZbYSZvqmgikq3///////96/////OLQCKPLQdmjhjfdRZZdWYjytieljv4///////5//////OMRDJQMOdmkiigdTWbcZWfyrjfjlt6//////' +
        '/+//////NMRFFTKMdingifdVUacZSWrwsghlo07///////9/////NMREGSKMcjkgjfdTVZbYSaurpgijo3+///////+/////OMRDHQLNdlkgiecRXZcYUfwqndkit3//////////////OMRD' +
        'IQLOelkgjedRXZcXVgxrmekkt5//////////////OMRDHQLNdljhifdTWZbYTgxqlejkt5//////////////OMRDHRLNbljihgcUUZbYSevqodkit4//////////////OMRDHQLOdmjiifcS' +
        'VZaXThyqkejkv6//////////////OMREGQLNckmhjfdUUYaXPaurofjis4//////////////OMREGQLOdklhkfdTVYbXQbtspglkv8//////////////OMRDHQLPdlkijfeTVZbXSgvtnell' +
        'w7///////8//////OMRDHQLOclkikgeUVYbXReusqdnjx6///////8//////OMRDHPMOcllikgeUVZbXRewsqfmmx8///////+//////PMRDIOMOcmkikheTWZbXSixrpfnn08///////6//' +
        '////PMRDJOLPenkikgeSYZbVVkzungnp29///////7//////PMQCLNLRfnjjjhcSZbcVblyzjllv4///////////////PMQCKPKRdmijihcSabdWYixynhmr4///////////////MNODJVIN' +
        'alkgigdUbffcUgn36koq5/////////+/////HUSCJVaOnunmntoeqrzxbhzs/y5+/8//////////////',
        'ApGn3SwGTzS4UxMl2SuKqCZ2OxQqAQpSjJc4WXjy+Pm6AqFn1SvFSyR3UxMm5RuJnAXyx6P/IX5QrQa5aSew/OiuApElwMtALuNxNqEdvHh+c0Kj207Lb5WzHf7LrXixBOc2ApFmwLuBLwPz' +
        'PtHhyMlDh6Pn7dAOh/c3SnDZ6dq4HQX6AqFoxKvDQ1U6U1Mp6TsLqCVtBuHUrNqGh7WqJnFhWkLjAqFpxKvCR2W7W4Qu9YxQuEWuCzLWuTuNpFd1S0O3XiHlAqFnwJvAR1X5W3Ru/XyQvCSr' +
        'CzKSqQuMpEc3S3R5RdEjAqFnwIu9S0Z5X1St/UzOu+MmMwHPmIsJoCa2O1dzGc5iAqFpxHw9X2g7d3Yv/W0Qy8JjWmFLjBoEl/VzO1fxAf4gAsJu1v0GiBtOrOrQdoRDNMdfhgq/S1W8a6Nu' +
        'Sncr9e4jAuOx3v3PvPAe8c6aoJrKUUi+jzWmFlLzO2Ileq3n7h3nAvSz5w6T5UIiIiGh1RzTfsqCtCWwJqP7czUywAT0TxNbAwS06v8T7UIhHiFj1SyTfsoEsETvFnK4btQp2+PyRvNVAvQ1' +
        '7v6S3TGgDeAfwOuPcnYCo/Nq8f8tSlDgByCo+eEfAvR17v7S4VIhEgBgxQwRcpeGq+QrAiBxVoJmq2EpIkJwAwS07v8S5XIkGiDizTzUcufJv/XsGkI0XuRvr8KuOxJ0AvR07v7S3VGhEgBg' +
        'wQwRbqZFt9VqCfDwVqMnn3EsCyA7AvQ06v5RzTDfAd+dtMsMYlF+p2Oj4SykOf+alt7uwDxPAvSz6v6R1VDhEhDfwPwQYpo/p3Tn+d99SoUUm76vu9mMAvRz5v4QyTAfBeActLrKVqY9iwNh' +
        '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' +
        'iggffgcfgaehaehbehcehgehkfgnggpgfqhfqhfqhfpgfogflgfigfeggdfgefgjfgpffuffvgfsgfqgfqhfqhfphfmgfiggfggfghfgggghfggfgggggiggkgglhglhfkhglhfmhfmhfkhf' +
        'gggdggZghYgiYfiYfiXfiYfhafidghgggihghhgghgehhbghZhiXgiWgiYgicghfghhhgihgihghhghhgjhgmhgpifqifpifmifihgfhgeggfgheghchhZhiXhiWhiVijVhiUhjWhiahhehh' +
        'higkiglifmjfnjfnjfnjfmjflifjifhigghghhgihfkhfkhekifkiflifmiflifjhffhgcghbghbgicfhdgifghkghohgrhgshgthfshfphgmggjggeghZghVgiVgiXgiagieghgghighkgh' +
        'lghlggmghlggjghgghfghgfhhghifhjghifhhghhfijghkghkfhighffidfibfjbfjcfjcfjdfiffigfihfiifhifhhfhhfhhfhhfhhfhhfhhfhifhjfhkfhlfhmfgofgpfgqfgrgfsgftgf' +
        'tgftgfsgfrggqfgpegodgncglagkZgjXhkUhkRh',
      ),
      register(259.6,
        'HCNMgjggRWaxz/04922//+QCOFjqljTSZk981/586///QDNEhqkiTSbh/7z/494///PDNElrrdRRbk974+/+////QDNElrqdRSZl174//+/+//QDNEkpndSRZi0829/8/1//QDMElqndSSaj' +
        'y73///9x//RDMElpqdSTaly53///7y//RCLFmoqcTVeny52///43//SCMGlmodUWgr150+//////TCMHiojhRZgt18w89/////TCNFktleSXem17x///////TCMFlmmbTVfn74w69/////UC' +
        'OGlnidRagt67w57/6///UCOGkoldSXel/5v94/+///UCNGlllbRVgm/3w56/6///UCOGknjdQYir66v43/6///UDOEkskdRWel04v62/1///UCOFkokcQWim03v45/3///UCNFmokbRXhnz3' +
        'x35/2///VCOFlrjcPYfnz4v62/2///UDOEmskbPWglw3w64/4///UCOGmjkbQVnp22v45/0///VCPFmqlcQXjku2v53/0///UDOEnqlbRUegu0u34/4///UCOFkmlbSVniu0t65/0///UCNG' +
        'jkjbQWkpx1t466y///UCNFnokaRWjkt1r475z///VDOEonkbSWihv1s7772///VDPEmpkcRZhov3t7+83///UCOGkkjaSWkou1s493y///VCPFkqicQafrv2t5+36///VDPEmolbQXgkv2t5' +
        '980///VDPElqkbSYjlu1r484z///VCOGkkicQXhut1u3+20///VDPEnpjbRZiou0s493y///WDPEkqjcRahru2t4940///VDPEkqjdRZhqu1s394z///VCOFkkibQXhqu0s4840///UCOGkk' +
        'ibRWhrs0s3942///VDOEnnkaTWhju1t5971///VDOElmkbTXlnt2t5840///UCOFjlicRYiqu3s4720///VDPEjnjdRZeov4u4+41///VCPFjjidRagst2s2813///UCOFkjicRZgpu1s361' +
        'z///WCQFknidSbhnx3t5+43///VDQEjoieQbgnv3s5961///VCQFjljeQahpu2r4742///VCPGjkieRbgqv2s4843///VCQFhnifQbemx2t2840///VDPEinieRZeot2r4940///VDQEhnie' +
        'RZenu2r3/54///VCQEimieRagpv2t3+75///VCPFjlidRZgrt1s3853///VCQFjkidRagsx1t4873///VCQFilieRagry1t4973///VCRFhmieRZfo02t59+5///VCQEgmieQZdpy2s4998/' +
        '//VCQFhlifQZery2s4985///VCQFhkhfQceqz2t2985///VCQFikieQYeny1q3871///VDQEjljeQagqy2q3864///VCQFikifRcgsz2r2965///',
        'Ap7UCnfxV7CxyXZuStCn61Aq6R3R6c6DRy/ZkuUxK9S5Ar8T4T9e9HZ1Ler1b1SOQ4Ar7T5Z7e6EZsYWm2bwPRQEAq6S5b2e3CXpbUe4SwO3NXAr7T5a2e3EZqZWg6SzY6NiAr7U6c4f4Fas' +
        'YXk+W3d6WoAq6R4f4e0CWpUSh9U2YyWoAo4N1f2ar8NgMIX3M1MlriAm4K1e5Yq4IaCBW0R3ETqTAn5L2e+cw8MeHGe+YMI2yYAn5M0c8bv6JbIFd5T2/F7UAm3Kxc5Xq2DUB+UuJm7F5PAm' +
        '3Jxd6Xp1DU09TwIo8HlVAm2Jxd5Yq0AUv9UuIj91kTAm2Jxd5Yq0+Rv7TsIZ93jSAn4K0f9cu5HWzDa4P7H6ubAn4Lzc7as2EVvBYwJoFAtVAm2Kxb4XpzARq9SrFkB/oPAm2Jwa4XozARo7' +
        'RoGgA5lNAn4Myb7bs2FYvCauMlG8sWAn4Nzb8bt3HYzDaxOqHKwZAm3Kzb6Yq0GTu9TtHs8LgQAn4Mza5Zr1FWyAXuLvIHuQAo5O0Z4bt4Ga1DavNyNIyXAn4Mzc6as3GWwBWvL1GGqVAm4L' +
        'zc7Zq3KUuATxL1CblRAn5Mza7ar4KW1CWxN1GNsSAo6P0X8ct6MY7Ga0P5LPzTAo7P3c/fw+Tc+Ke7W/OZ2lAn6N3e+du9Sa4Ha5U7IbtbAn7N1d+et9Pc4Ia3U7KQuTAo7PzW8dt7Na6Hc1' +
        'T5LLwRAo6O0a7bs6OZ4GZ0S3HOtTAm5M2c8bs6PY0FW0R1DVoVAn6O3b9du8Sb6Jb3U6JYvZAp7Q4b/gw/Uf/Ng8ZAPd1eAo6P2b9ev+Rd8Ld6W9LdzfAm5M1d8bs6OY0FW0Q1BYobAm5M1c' +
        '7aq5MYxEVyPz/SmXAo6O1a8br6Ma2Gb0S2FSpSAo6O3d9ct8Pa1Id4U5EYsfAo6O2d9cu9Rc1Id5U5EYykAp7P1b+dw+Tf7Lg7W8IbzkAo6N0e+dw+Td5Kd7W7GdspAm5L0e9cu9Rc2Ha3T3' +
        'BaklAn7N1h+hxCTk8Mf7Z+Nc0mAo7P2iAizDVl/PjAcDRi1qAo7O2iAi0CWk+PiAcDQnyoAn7N2i/izDUk9Ng+bCRkwcAo7P1i/izEUm/Pi+bATe2iAp7P1h+hzDUk/Ph+Z+Oc0oAp8Q1i/i' +
        '0EUl/Qi/b/Qd4sAp8P1i/kzFUl7Qg/dARd6rAo7O2i/iyEUj5Nd+a/NdxmAn7N1i/jxFTk7Oe+cBSgzjAo7O0i/jxERl9Of9bAUc2jAo7Pzi+jyERn+Oh9aAUe1dAp8Q1i/j0ETnBQk/bDWk' +
        'zfAp8Q2kBk2FVpCSmDeGXn1jAp8Q3lCl3GXqDUnFhGYl8qAp7Q2jBj1DVmCRlCeDUk4tAo7P1h/gzAUjAPjAbBSkzoAo7O0h/fxASi9Ng+b+Reye',
        'IAmIIZIHNMKMOPLNPJPNNXRLeUJoXGnWIfaIicLjdKedHggJjfLchFghKghKchGagEmhHejIXiEhhLpgGihMcjFghJohFjhLakEfkKnhFhjLdiGhjLnhFogFdiGjiLjfKafEfdJkfKgfJbgE' +
        'efIheLbeEafEaeEddHgfLdeIbdGacEYdEYcEacEaeEbeEbeE',
        'AHfAIfAKgAMgANgAOgBPgCQhEQhGRhIRhKRhLShNSiNTiOTiOUiOUiNUiNUiNUiNUiNUiOUiPViRViTVhVVhXWhZWgbXgcXgeYghZfjZflaeoaeqaeqaepZenaekafhbfgbffcffcgfcghdf' +
        'idfkdfkefkeejeehefgefeefeeffefgffgffggfggfhgfigfjgfigfgggeggchgchhchhehhghgihgiggiggghgfhgehgdhgchhahhZghZgiaghcghgggjggmhgmhgkhghigeigbihZihYhh' +
        'YhhZhhbhhdhhhhglhgoggqgfpggngglggjhgihgghgehgdhhchhchhdhhehhghgihgkhgmhfohfphfohfmhfjhgghgdhhbihaihZihaihcihfihiiglignhgnhgnhglhgjighigfigeihdih' +
        'dihdiheihfhhhhhjhglhgmhgnhgohfohfpgfogfmhgihgfhgdhhdihfhhghgihglhglggkggjgggggeggbfhafhafhbfhdegfeghffiffjffkffkffkffhffgfgeggdggbggbggbggbggcgg' +
        'efggffiffjffhfffffdffcfgbfgafgafgafhafhZghZfhZfhafhbfgcegdegdfgefgefgffgffgefgefgdegdegcegcegcegcegbegbegbegbegaegZegYegYegYegYdgYdgYdgZdgZdgZdg' +
        'aegaegaegaegaegaegbegbfgbfgbegbegbegbeg',
      ),
      register(345.8,
        'CFQajRfm/5//0///CFNZjZUo7x54x0//CGKehbUg876/+t//CFMjcdVb1+1//n//CGNkcdVZy/0//q7/CGOjbbWav/0//t8/CGNjaaUZw/0//q9/CGLjZZTbq/0/9n//CIJhYYSel/x//t+/' +
        'CIJgXXQbl/y/+t//CIHhXXPah/w/7r9/CKHfXZPah/v/6t+/DHHgWWPai/v/8y//DHGgXYQbf/w/4x+/DHGeWVQag/w/309/DHHeWXQbd/y/z41/DFLgWSQXo/u4/12/DHHfWWQaj/x/z3+/' +
        'DIGeWVQZg+v/24//CHIeVTPYh/t575//CGKfWVRal/w/20//CHIeWVSbj/w/74/+DLFgWXPbc+v/x4//CFMfWUQYq/v94t//CGMfXWSbq/v/4s//CIGfXYQcf/u9xr//CJGdYaRef/w+xs+/' +
        'CGMeXWRbr8s/wv8/CGLfYYRbp8t9vx6/CGJeXYQbp/u7vt4/CGKeXXQbn/s/zv6/CFNeXWQa0/u/z47/CHKeXXOaq7s8xv8/CHJeXXPbn9q83z8/CGKfXXOcu+t/346/CGMfWVPex6s/042/' +
        'CHIfXZPgl+y502//CGJhXXQir/w71zz/DIGiYaQig7x79z79CGKhXWPj18x//33/CHIiXXPkr7v7712/CHIiXYQkt9x//87/CGKjXXPjz8y+/41/CHKiXXQmw9z//23/CIHkYYQdp8w751//' +
        'DNErZaRWh6x3238+CKHkXYPYr7t+532/CJIjXYOZu7s/8x2/CLHkXZPYn7t/5u0/CJIiXXPct7u//r2/CIJjXYPer7v/+oz/CHLhXWPm67w/9r4/CJIiXYQbl+v//qz/CKIiXYPYl9w96w7/' +
        'BKLhXXOZw/q//4//BNJhXZPXm6x80y//BMJgXZPXn8s+1y//BMJhXZPYn7s/22/+BMJhXZPXo5s/11//BMKgXZOZq4q/51z/BKLgXYOcu5q//54/BLKhagRdp8w9874/DLDjgkXko/4+//8/' +
        'EGFbXgUaVilvysSn',
        'AbE2bIj4vMQCfCvpAdL5YYoyo0PHu8q3AcM3Mjiogu5Js047AcO3Lmjqfr4ge28nAcQ5Mqlrlu6eX6+oAbQ6Nrmrou4aX2+qAbP4Mplsor1UWw5mAbOzLmisnnyPTvzzAbNuIjfnlksJPss7' +
        'AbLsGgcijhoGIlk9AaJqEdZfiil3BfZgAaIqEcXdjllw6gWjAZIpDbVddfksyfQjAZIoCZTbadimrdDeAZIoBZSaZhgoqa+ZAZJpCaSbYjfrrZCWAYJqDcVeamj7sZ2TAZJoCaTbbkj0sUif' +
        'AZJmBZTabki0sVgaAZIoCbUbcnh2uWvVAYIoCcVcbqf2rSy0AYImBZSaamdyrNe1AYInBZSabmgpwQVkAYIqDdVfcpj70S8ZAYIpDcVgaTkG2R8VAYInBYQcZSif3MCXAYInBXQbaVih5IBa' +
        'AYHqDbSdZWlq/HskAYHrDbSdXVkrEHtsAYGqCaSdVTinDBo8AYGrDcTeUUjtGBqEAYGsEcUeTXlxKDvNAYFrDaScTUjvJDxLAYFqCZRZTSjxICzOAYFrDaSZRVmzHFxQAYFsDaSYUWmtLKuV' +
        'AYFsCYRYTUjoKMrXAYFrAWPVRPgmINsMAZFrAVOSQNehALtOAYFsBXQUQRfl+LrWAZFqBXQPQRdlBMrdAZFsBXQMPSdlAO1TAZEuDYSPRVfoFU0MAaEvDXSMRVelASwNAaEtBTQHORce4L1N' +
        'AcDs+ONELMZXvD5JAcDr/ROEMNbdxN0JAcDrASPEPNcjyNfhAcDsASPEONchxObiAcDuCURFPQdn4RYoAbEvDXTHQTepDSYpAbEvEYUJRVesHUapAcEuCVSHRRch5UbiAcEtBURIQPaexRYd' +
        'AdFrBUSJSPcjzQZjAdFrBTRJTQdd1QejAdFsATRJTPdf0QdeAdFrATRJUPegzPYcAdFrATRJVQgiyPifAdFrBUSLVQgpyPinAdFrCWTNVRfr1QgoAfDsDVUNURdf2OVlApBxKOVLTSYg1QXw' +
        'Au+7TDZJJWnbxVWE',
        '4FU4MT4VL4WG4XI1ZMyaOrbNlbLgbKgdNdcNghHdiLcgLfhIojGfiIcfKgfJjfaabkVeMmgVlgcZgRZdRmhOkiPfgPjgPniPhiJfgHhiFmjEgjHfhHbhLniFggHhgGniGpjGhiIWfIdcKedI' +
        'bcKgdHjeEngEfeHedIcZNXZKXZJXYJYYJaXKaYLUVQLCTIAe',
        '/Mc/Oc/Qc/Sc/Uc/Vc/Wc/Xc/Xc/Yc+Yc8Zc7Zb6ab5ab4ab4ab3bb2bb2bb1bb1cb0cbzcbycbwccucctccrdcqdcoddnddlddidehdfgdfhdgfdgfdhfehgeihfigfiefidfiefiggihhi' +
        'ghifhiehidhidhibhiagiagicgiegifhhehhfhhhhhkihnihoihnihkihhihfhhehiegidgicgicgicgiegigfiighjghjghjghhghhfheehaeiYeiUeiUfjVfjYfjefiighmggphgqhgohg' +
        'lhfghgdhgbggaghZfhYfhXfhZfhcghgggkhgnhfphepheniekhehhfghfghfggfggfggfhgfkgfmgfnheoheniemiflifjhgihghhhfhhfhhfghgghhghhhghhgiigjigligmigmiflifiif' +
        'gigfigfiggigfhgehgbhhahhbhhfhhjigmignigmhgkhgigggggegheghfghhggjhglhgmhgnhfnhfnifoifqifqifpifmhghhgehhagiXgiWfiXfiYeibeideheeheeheeheeheehdehcdh' +
        'bdhbdgcegeeggeghegiefjffjffkgflgfmgfngfngemgfjffgffefgdfgdegeegeegedgedgccgbbfZbfYbfXcfXcfXcfXbfXbfXbfXbfXbfXbfXbfXbfYbfYbfYbfZbfZbfabfbafbaebae' +
        'aaeZaeYZeWYeVXeTVeQUeOSeLQeHNeEKfBGgABh',
      ),
    ],
    [ // e
      register(129.8,
        'IGEMYcffgcZVRVWWWTSadeYXcedkrx3sy///////////IFENYcfggbaVPVYYWSTadbWXddhou3ww8///////////JGEMXadffabWOUXXVQTabaVWcgnrx2z256547///////JFEMWbdffbaW' +
        'PVZYWTTdedYaeirw1/798///7///////IFENXcfgiddZTYaaYUXdicZafjty59+/////////////IFENXcfghdbXSYaZZWZdgcZbglsx4y2835516///////JFEOYbefgZXTPVYYVRXddZVY' +
        'jpw012/2273z8///////JFEOZbdhgYUSRWXWTQYecXVZlsx5z38yz2yu7///////IFEOabdggXTSUWXWTSZgbWVdnv211+5x02wx6//+++++JFEOaaddZVQQXXWVQTaaSRevw3y2+1uwxsr0' +
        '/5244444KFFOaadfbWRRYVVUQTaYQOgzz316/1vwyupw/7022222KFFPaaegdYRPYUVUQTaWOPmy063+/0vyzus2/+244444KGFOabegeaSPTTUTPQZVQNfz0802/4wxzvs1//755555KFFO' +
        'ZbegfaSPWVVUQQYWQMcz0502/9zx0wsy//977777JFFOZaefdYRPYVVUPRZWONgz0515/4yyzvr1/+655555KEFQZZdgdXSRXWWUQVaWNQmy011//3003xv+//344444KFFPZZdebWRQXVVU' +
        'PTZWOQjvz329/5zyzvs8++233333KFFNXadecXSRaWXWQSZXQNcvy525//10zxux+8000000JFENXadebXSRaWXWRTaYQOfvz549/7zyyxvy97yzzzzzKFFNXadebXSSZXXXRSZYQNcvz446' +
        '//1zxwtv/8xyyyyyKFENXadebXSSZXYXRTaXPOguz56+/+31zyu0/+011111KFFMXaeebYSRbYYXQSZXQNesx468/+30zyuz//000000KFFNXaeecYSRaYYWRTZWPPhsz79//8211zy6//01' +
        '1111JGFMXceecaSQaYXWQQYYSNbqy257//2011yx6/522222JGFMXceebaSQbXXWQPXYSNZow278//1z00yy5/644444JGFLWcfebZSQWWXWRPVXTNVnv177//0z0zyx3/+55555JGFLXcfe' +
        'baRPXWWWQPWXTOYmv166/80z10xy3/844444JGFMXcfebaROYWWWQPWXRObow289/8001zwz4/311111KGFMXbffcZQOZWWVPPWXRPcox29//50100wz5/zxxxxxKGFMXbfebaROVVWVPPWX' +
        'TOZlv079//z010xx2/522222JGFLWbffbZSQTVVVQPUYTOVjry9//90z21zy3/+55555JGFLWbffbZSQUWWVQPUYTOVkrz+//+z033125//66666JGFLWbeebZRPVVVUPPWXTOYltz88/+z1' +
        '22zx4/833333JGFLXbfebaRPUVVUPOVYTOXksy88/801320z7/855555JGFLXcffbaSPTUVVPPUZTPXlrx+///1134109//66666JGFMXbeebaQOUUVUPOVXSPajsx78/9023202//744444' +
        'KGFNYbffcbPNYVVVPPWXSSdkx078/61332z8//433333KGFMXcfeabRORTUUPOUXTPYiqx9+/9124302///77777KGFMYbfebcPMTSTUOOUWSQbiuy77/60121z8//533333KGFNYcfebcRN' +
        'QSUUPOUWTQahsy88/6023428//744444JGFMXcffadRNRSUVROTWTQYgrx///4013329//955555JGFNYbeebbQMRSUUQOUVTSdiuz89/3y010y/+8322222JGFMXbeeabRNQSUVROTWTQYg' +
        'pw9//8124237++/77777JGFMXbeeabPMSSUVQOUWTRbgtx89/512433//+866666JGFNXbeeaaQNRSUUQOTVSRagsx+9/402321/+9855555JGFMXbeeabQNSTUVQOTWTRYfqw9+/6y1331/' +
        '99855555JGFMYbeeabPMUTUUQPVWTTchux+//6z2444//+977777JGFNYbeeabQNSTUUQOTWSRZgsx///6y1343/89+88888JGFNYbddaaPMUUUVQPVWTTfkx0+//5024449/+977777KGFO' +
        'ZbeebbOLWUUVPOVVRTfjv078/402333698644444JFFOZbeebbPMUTUVQOUWSSdjvy+9/5z1322687744444JGFMYbeeaaTPRTUVSPSXSQWhow////z0333558988888IFFNXbehdaVRPSTU' +
        'SPTZTSYhlu17+/11241168++++++IFFNYbeeaaSPSTVVRQUXTRZhqx/+/8z3542/8+/88888KFFQbbfecaOMbWWWRRXWSWimw478/z1453989/544444JFFNYceeaaRORTVWTPTXTQYiqw//' +
        '/7z2552858+77777JFFNXbegcaVRPSUVTORYTRWhmu468/01443056888888IFFPYbeiebVRQSUVUOSYURWflt067+114440/4888888IFFPZcfidbVRQTUWUPSYURWglt05690043308577' +
        '7777IFFQZcfhcbVRQTVVUPSYTRXhmu4577z1432245766666IFFQadffbbTPRUWWUPSXTQYirx///204653+57855555JEFUedffbZQObXYYSSXWSYkpz/+/858986/+//444444HDFbedjk' +
        'gjVTibceVWeeYaov3/7+67///8+/////////CHIZdftsjfcbfkmllmpmlgs1054zz28++///////////',
        'Ao/MhHi9f/Qs3UuLguJgAbt4bt9WyHyBNzZsHbtve3MRAo+NiJl/hBTu+ZzPkxOoFfx8ct8gwd6GMUwLV0xCr6LSAo+OkLpCmFZzEi6Yt5azPq7Ll0knb6GbIf9Ur+rKxPXFAo/PlNrEoHb2' +
        'Fk8aw8c2TtBPq7evY8OmNj+byFhQMXCHAo/PlMrEmGZ0Ff7Wq5VwNi6FeyTlQmIj5XzEDUdvNpCTAo/OlMpDlGdyHf7Vm3SsLev/VlNY2h5s2OrGNgYsOu+iAo/PnOsGqLq1SpHesDe+as3O' +
        'dVWWuqBFbDZZidWvQKTwAp/RqSwLyRv6YzPn2PuKo6CdyYin3MIZvTt5QZl+WgW8AqBTtY0S+X0+d4Tt7TwJvAHjBdDr91Oh9g0/Uh1GZpbAAsFWxi+eLh9a1VxAe/g7HJHh/oCpS0LiGizC' +
        'Sl6Hb0+sAsFUyh/dIg6WxQs7W0Ww7DwQpi1ZNq/W1So3NMjvOw3NAsETxg/bGg6SwOq6UxUr2ArJlbzWGj2RuIcwmGcOJrxDAsFVziAfJjBV2UwFZ6b1DKwWujBdNxJjCgzD4X2LlIneAsGW' +
        '0jBgKlCX4VyFb8e5FNxbvrBfT3NlEi2G5b5OkInRAsFVziAeIj9X1TuAZ6b1AJwVql6cPwHh+bxCyUwGd/dHArFSyf+bGh2VwOo3U0Ut0/mKadwUIk6UyMb8kFdoPwO3ArFRxd8ZEf0SuJlz' +
        'QxQpx7iGZZnN9avKoCT3a5WiFlJoArGTyg9bFh3VyNp4V1Vx8CsOifuUBn+X0Rr4qLk3UyW5AsGUyh+dGi4ZzPs7Y4Y1+EuRjkvWHrBa3Vt6wPm2Z2Z+AsHUyh/eHi5a0Ru9a5a3BHvSmmyW' +
        'FtCc5Xw+xTq5b7gDAsHUyh/fHj6b1Su9a6b3/IvUnn0YEuDe7Zx/tVt7d+jEAsHUyh+gHk7a0Rt9a6a1+JtUnn1ZFsCd7ZxBmUs7d9hAAsHUyh+gHk8Z0Pt+Z5Zz9KsSmm3XGpBb6XwEkRp8' +
        'b7d8AsHVzi9hGkAW1QvEb6b2ENtTrp8WCrDd8a1KlS1KbAb+AtIXzi9iGkDT1RwGc7c4IQtSsp9XCsCe9c3MmP5OdCc8AtIY0j+kImIV4U0Mg/g9PXxVz7JcJyNlFkBYyOEZsIpMAtIY0j+k' +
        'HmHU4T0Mg/g8OVxUyzHdJyLlEj/VvLEWnFkIAtJXzj+kHnGU4T0Kf/g8LUxVwmCeM0IkDi+TspEWkHkGAtKXzkAmIqGX6W2MiDjAOb3a0pDmR7LqJpEaxvKdrQvUAtKY0kBnJpIX7X3OjEjB' +
        'Rg5Z4sDnP7LrJoEaytLeqRuVAtKb2mDqMrPaAc9WpJqHdpCfFdXvYGg4a4WvGga2LZDgAtKc3mDrNsQbAc9XqKrHdpDfFbXvZGf5a5XtGfc0IdCjAtKb2mCqMrOa/b8UoIpGZlCcCYTsVDZ1' +
        'V0RnBcZuAb8gAtLc3nDsNtRbBc+WrKsIcoHfGXYvaGf5c6XuI4e1HjCmAuLd4oEtPuScCeAZuMuKetLhKYcycIk9g9cxN5i7NpHtAtLc3nDtOvQbCdAXtMtJbrLgIUYxdIh9e8ZtO8g4KsGv' +
        'AuLb2nDsNwPaBc/VsLtIYpKgFSVwgHe8d7WqP7f2GsEvAtLb2mCrMuQZAb/WrJrGZnKdFWWuaFb4a3UlN2czFgBfAtKa1mCrMvQZAb/WrJrGYmJdDVXubDa4Z3TjN1axEiBhAtKa1mBqLuQY' +
        '/a+WqIpEXlIcBWWsbBX1V1PdLwUs/c8cAtKa2mBqMuQZ/a+XrIpEYmJdCZTvcBX1V0OjOvStEcAiAtKZ1kAoLtOX+Y8VoGmATkFc+YNrZ5RvOsFmKqLl2a6nAtKa2mBqMuQZAb+YsJqEZnMd' +
        'FWWucBY1V0OiSxUxJcCiAtKb2mCrNvQZBcAZsKrGZmNdGUYxfFa3Z2RcU0ZzIgEbAtKb2mCrNwQZAcAZsKsGZnNfGZYygGb4a3RVU1ZzIjDaAtLc3nDtOxSbCeCcvNvJcsRiLbb2kKh+f9Ya' +
        'b7f7TmMmAuLc3nDuPyScCeCcwOwJctRjLZb2mLi/h+ZRc9h9UoLnAuLc3oDvQzTeDfDdxPxLevTmNYe5qPlCjBcSgBkBXuQwAuKc3nDuQ0SdDfDcxPxLctRuK6f5sNjCiAZLgAk+SyPyAuLb' +
        '3nDuQ1SdDeDcxPxLbuOxH5f5rNiChAXLf+j8RwNqAuLb3nCuPzTdCeCcxOxKdvPqItf4nMhAe/XPe9h9ToMnAtKd4nCuQxUeCeAdxNwJhxRmLeX2eMj+c9Yph7d+VoKlAtJd5mBsQvSeAd/c' +
        'xMuJgxOkKcO1WIj6Z5Vsi3Y6TpAjAtJc4mCtQxQcAdAbvMuIcuNkIbVzgHe8b6S0c5d5PnCjAuKa2nCuQ0PcBdBawNwIatNpFXX1oHb+d7OGb8i5NkGUAuJa2mBsOwRb/b+bvKtIdtLiFXUw' +
        'eFY2X2QcZzZ4OhBdAtIb3lAqOuRc+a9axKrIgwKiGZEyMBYxTxRjcvS1Qk5cAsHb4kAoOtQc+a8ayIpHgvHjFZC0K8YuRwQmftOwPj2bAsGb4j/oNsPb9Z7ZxHnFdtFhDWDvK5UrOtNjZrKt' +
        'Kf0ZAsFa3j/pNrOZ8X6XuGmDaqFdATEoL2OpLqIcPoHrEYzVAsFZ2j/qNtMY9X6WrGnCXoEc+QNnX0LqMqHVLoIpAU0YAtEV0g/oNuHY8Y7VpInAToEf96PubvMuOnRuKrIe9S1jArCOqY3i' +
        'Fp2QgUd1iSxKc7PtG3XBiwT0NjXwMuGWpLydAsCGOc0d6Tt8e2c1Kk/XlCZu8wTBiSV/DjX1TxGSqIoi',
        'IPYIQaISVIRSISUITbIYeIYPIXbpWNnaQqeNieOgeVqgf0gPxiLpiQthVrhPpiMnjNsmPjkKfkSaiJdiQijQpjHhjQZgIZeNagOafKXeLbgOkhPbhQgiGfiLdfQjjKbhPdhTchPbgKcgQZfK' +
        'feUigNgfJSbOIaKbbZsfNUahIYZIYLIZPKZWXZq3cr3Th3Ay',
        'AUUAVVAVWAWXAWXAWYAWYAWYAWYAWYAWYAWXAXXAXWAXVAXUAXUAXUAXUAYVAZVAZWAaWAaXAaXAaXAaXAaXAaWAaWAaXAaXEaXRZYdZZkZbpZcsacsbdpcdncemcfndfpefqegoehleijfi' +
        'ifikfilfijfigeidfhefhjfhqghwgh0gg1gf0gfzggyggxhgxhfxifvigsigpignhhnhgphgthgwhfwhfuhgrhgphgphgphgphgohgohgnignigoihpjgrjgsjgrkfojgljgjjhijhijihji' +
        'fihcihahhZhgahhbhgchgdhgdhgcihdhhfihiihlihnihoihpihoihnigkihhiheihbhhahhZghYghYghYghZghafhcghbghagiZghYgiZghaghafhZfhYfgXfgWffYfgafgbggdghfggihg' +
        'khfkhfhhgehgbhhbhhdhhfhhghhhhhhihghgfhhehhdhhdhgdggeggfhghhfjigiiggigdigbhgaggbggcggdggcggbggbggcggcggcggbggbggbggcggcggcgfbgfZgfZfgZfgZfgaefdfg' +
        'ffggfggfghggiggigghgfgffgffeffaffWefSdeOceKceGcdFddGccLccTddbdeieeneeqfdrfdqfdkedceeUcfQceMbeJbeGbeDbeCbdAbdAbdAbdAbcBbcCccDccFccHccKbcMbcQbcTcd' +
        'Yccedcndcydb5cb9ba/aa/ZZ/XY/WY/UX/QT/MP',
      ),
      register(259.2,
        'FCOSVUTUTSafhs4/631111HCPRRSUWRPWbnt36xnxyyyHCSSOQUWRRVapu67uqwxxxICUSMPTVQRVant53orv000ICUSMPTVPRVboz71kvuxxxICVUOQTVPTVdt58znyx222JBWVQRTUPUWf' +
        'v691pz1444JBWVQQTUPTVey7+1rz3555JBWVPQSVQTTcy++2r01666JBYVQQSTPSRay9/1s22777JBYVPQTUPRRbx8+2x44999JBZWQRTTPRRcy8+2x33666JBYWRSUUNQSgz+8vy48333JB' +
        'YWQRUUNQRex98uw24444JBXVOQUVPQRbw+/xw23777KCWUMQWYPQPav99wv25666KBYVORWYQQSdw97ux35555JBXVPRXYOQSew87rw78444KBXVORWYPRSew86sw48333KBWUNQVXQQRbu7' +
        '/ux37444KCXVNPUXPPRbt4/vz6/666JBYXRSWYPQThw54s1+9666JCWUOQUXPPSgv25ry96444KBZVNPUXQQScu3+t0++999JBYVORVXQQUfw56u0/9777JBYWQTWWQRVhy74tz+5444JBYV' +
        'NQWZQRUev88s0/8888JBaVMQXaRQUfx/5uz/7555JBZWSVYXSRWk3/3t1/8777JBYVQTYXRRVjz/1u0/7555KBYVNRXXRSUfx/4uz87666KBZVNRXXRRUfy/4uz88555JBWURUXVQRWn3+zu' +
        'y64666JBWUPTXWQRVjz/0sx/6333KBWTMQXYQRUfy/4ty66444JBYUOSYWQRVi0/0v18+888JBZVSUXWQRWm1/zw1/9999JBYUOSXXPSWkz/0wz+/999KCZULQXYRRTey/3u04+555JBYWVW' +
        'XVQRWp6/zz6+////JBYVSUWURRVn3/ww37////JBYUOSXXQSWiz/1w16/888JBZUMRYWRRUg0/5u25/555JBYWSWZVRRWm280w4+9888ICWUQTUSPPTm4/yu227///KCaUKPWWQQUgx+8s05' +
        '7666JBaVNSYWRRUgz/4v46/555IBWVTVWTQPUr79yz95////JBXUQUWUPSWkz+0v2/8333JBaVOSYXRSWgy/3y49/777JBaWOUcYRRUix81y6//999IBXVSWYVQPUn4+vy468777JBZUOTZY' +
        'RRVgy/2x28/666JBbVMRaYRPSey/4v37/333JBXXSYeYROSm18w0/6+777ICXVOUaWPNRjz7tw869444JBaXNSXWQRUgw80y58/666KCdXLQYVQQTdw/4y3/8999KCcWKQYVQQTev+303/8+' +
        '++JCaWLRbYRQTew/2z9//999IBWWRWZVRRVhx9v1///+++GCSTQRUVNQVky5w5//////CGOgcWWZXgkqx/7///+///BIfnrYYgfhnwv4358/////',
        'Ah2T3RoHdvJe2Z0gKTzKyZAgzS2QoHVtFcwYrlJRuFq3AfyT3RrLWxGdPdkxPVyHy9Ag0X4VuQa4KfOge8Ue9X7KAg2b4XwTd7NfRjhEUlAj+SAf3c4XyTd7KbSkhHQo+i8SAd2b2UyRa4DR' +
        'PhcBJj3Y3FAd0Z0RvOWz+LMaU5DdxSk9AdyY0PtNVx7JOXR2/awNf8AdxY1PvOYz4IVbU3/azNg8Aexa3PxQb23JWgY8Ce3Mi/Acxa3PxPa0zGTgX5+byHe/Abya1PwLYwtCMfVz4YqFY8Ab' +
        'yZyOuKWusALdTw2UmFV5AcwYwMsKVttANbRu0RlET2AdwYvMpKUrsBMaRryQjEQzAcwYuMpJUrrALZQoxOjCQxAbwZuNnJUrq/JaQmwNjCNtAcwZuMmJUrsBMZQlwMmCRqAdwZxNnLWswFSa' +
        'RpyNqGVuAcxazOoLXszHSZRo0SsKXzAYyayNpHUovDGTNZwRj1I1AZxZyNpHVqvEJUPcxSn8M5AbxZyMpKWrxGPVSizMrFQ3AczbzNuLYu0HTZUl2RtIX5AazaxNuJXsyDQZRfyUp/U2Abyb' +
        'vNuKXsxERZUg1NsDX3Ab1cwPxMZtzGSdXi5UvHb8Aa3bwPyLZtzGRrUh4cs+f/Aa1avPwKYsyERoSe1Wq5dDAc0bwQxLZu1HamWk4TvFhIAd1cwR0Nbw3JctYo8bzMkNAb2bvT1Nbw1HX2Xm' +
        '7izJlTAc1atS1Mav0HYyWl6TyJkSAd0btS1Nav0IasXk6SxIkQAd2ctT3Obw0IX5Zm8W0HodAb2bsS1LavyFS0Ui3ZwAoYAb1atR0KavzGWoUi3SuDnNAc2cuS1Mcw3KcsVn7YzOpVAa3buS' +
        '1Kbt0HP3Rj4ZwInZAZ2buS0JZuwEP1Qf1Wu9maAc2btS1LawzFa3Tj4UwJidAd6dwU3Qd26Qh8csDh+YxlAb8dxU2Pc15UX7doEl9HxlAb6dyT2Ndz5Ob8bpBk8OriAe4dzS1Oe28PmlbsAg' +
        '8cofAe7fzV5Sh3ATo+hzIlCj1oAa7eyU4Ndx8Ob/YqCh+W1gAb4cwR1Laz3Ke5Xl9j7NhUAc7dxR1Pb34Oh5cpAi9SlVAcAfzS2Sd55Ug9gtGjAT3gAa9eyQ2Obz1LZ6Ym/j2J7VAb6dwO0N' +
        'ay0Hb2Xk5dwKOKAd/g0R2Tg5+VjBizJpFk9pAaDi3U1Rd28WTAfwIoAJ1oAYDh4RyQc25SV9dtCm+MxmAaCf4OvQc46Tb5drCe+RtcAdDf5QvUg8AZj7ivKhDawlAfGi8UzanDKjvGw7ZzR0' +
        'E7AfGl8W4dpGMkyOuBd2XyKAAcDl9Y8ZnDJguNnCX0VtL8AX+i/Y5Rj6IaXJZ+W6ZvQJAT7jATxNh3FVdDa1c7g6pSAQ6iCCrPxm9bA3zvJ7i5uS',
        'IASIAUIFRIJQSNPbQIdTGcWFaXEaaGZaGcdGleLjgMciGdjIhkLkkLhlKYkHZiJtgHrfLZjFghMnfIciEbhFjeIjgJaiEdhInfIiiJXhHdeJhgKgiKYhGjfJpeFdjJYfHleMtYPOhMacOxYM' +
        'mfMbgEjeFqbGZgJXcJsaNqVQcbPScNQYLVVOjQUwKS2ASqAW',
        'ABeADeAGfAHfAJfAKfALfANfAOfAOfAPfBQgFRgJSgMSgPTgSTgVUgXVfZVfbWfcWfdXfdXfdYedYfdYfcZfcZfbZfaafaafaagabgbbhbchachYchXchYchZchcdhddhdehcehdehfehjfi' +
        'kfilfjkgjkgjjhjihjghjehjciibiiaijbijdjifjigjhhjhhjgijgjjhjjhkjhkjhjjhijhhjhgjhejhbjhYjiWjiVijWijZiieihkigphgthhwgiwgivgiqgilhhfigbigZigYhgZhgbhg' +
        'ghflgfpgfpgfngfjhfghedifbifbhfahfahfbhefgeggehgeigekgekgekgeiheghedhebheaheZhfZhfahfdhehgelgemgemgfngfngfkhfihffhecheZhfXhfVhgWggZggdgfggfggfhgf' +
        'hgfihfihfihffhecifZhfYhfYhfbgehgeigfjgfkgflgfmffnffngflhfihedieZieXheXgeYgeffehfejefkefmegodgpdhrchmegcfgUgfOggLfgMehRdgaefjefodgsdhwcizcixchreg' +
        'lffhgeehdchdbgdegdgfdifejfekffmegnegoehpegkfgfffZgfVffTfgUegXegcdgidgpchsbjvakyZlwZlqajmajjbigcicchZchXdgUdgTcgRcgQcgQcgQbgQbgRagTZgVZgYYgbXgfXh' +
        'jWhnVhqThtShwRhyQh0Oh1Mg2Kg1IfzFduCZqAV',
      ),
      register(346.6,
        'APaYcaSZ08x/////ANXjgURf4/vz1+//APZeeUQe4/757///AQaYaUOXy/0349//BQYUVPJSt/ty5///BOXTUQLTo/vuy///BOYUTQKQi90w4///BPXSTRNRh75z/+55BTWPRSOPd56x7433' +
        'BRWOQQMOc42uy966BQYRROJNd53tv/77BTYNOPMNa24vzzyyBQZQRPLPe51y8500BSaOOPMOc450xzxxBUaNNOMMZ160y100BRaPOOMOc36yx400BTZOOOMMa391z211BSZPOONOb25y21yy' +
        'BVZPNONMa28z1yyyBSZNNOMNb480yz11BRaONOMOd65z0000BRaNNOMNc53z2zxxBPaOPPMPe41xz0yyBQaOPPMPe54yzywwBQaOOOMPe62xxyxxCRbMMNLOc62wzxvvBQZOOOMQf62xxvtt' +
        'BQaNOOMQf71x0yxxBQaNOOMQg94xyuuuBQaNOOMQg71x2wxxBQbMNOMQf80x6wuuBQaNOPMRh81x2uuuBQaMNOMRh+0vzsvvBQaNOPNRh70w1rttBQZMOPMQh90w0rttBQaMOPMQh8zw0vxx' +
        'BPaMOPLQh+xuzwvvBQbMNPMQh7xu1tssBQcMNOLQh6wu2urrCQaLMNLQh9xw4vuuCRZKMNLPf4xy9vuuCQZLNNKQg5xx3uttCQaLMMKPg4wx7zwwCRZKLMLOe3zx4uuuCRZKLMKOe3xw7xvv' +
        'CRZLLLKOe3yx6wwwCQYMMMJPg50ty022CSYLLMKOe2zw0vyyCSYMMMKPg3zvzvwwCSZMMMKQh4yu1vxxCTaMLLLQi3zz4sssCSZMLMLRj2ww+rssCRZNNMLSl3wqz222BSaNMMLSl4zu1suu' +
        'BSZNNMLSk3xqyz22BSZNMMMSk4yu0twwBTZNMMMSj3wsyvyyBSZOMMMSl4xt3yzzBSZONMLTl6zt20yyBSaPOMMTm4yu4500BSaPPOMUm5wv/755BTcQPQQUk6rx//++AUabXYehm1vx/799' +
        'AUcfXYijkwxv1koo',
        'AZFAhEltjtCFiC4RAaFGf813QkpFZ25fAaEJi762YljASx1qAa+Hg41tkKayMzoNAZ4Fc20q1HdtB3hNAY0DYzym28cn56S+AZxBVwvk13bk5sLrAat8PsrfvuUa9jGRAbs6KnlaqlINefAJ' +
        'Aat8KmkbpmIPik9NAZu9KmlerqJPik5UAZu+IlidpnFLad3EAYv+IljcqoGNVd2AAYv/HkhanlDLVg7DAZvBGjgZmmBLYf9CAZxDHjhaonEObjAHAZxEHjgaonENXh/IAZyEIjgaomCLUh/J' +
        'AZyFHjfconBJVkBLAZyDHigcnnAIYpDLAZyDGjgdmoBLapBKAZyBGifcmpDNbp/HAYzAHjgdpsFPerBNAYzAHjgeqsENdtEaAYyAGifdoqBKctCkAZyAFhecmpAIaq96AYzAGifdopCKbr/j' +
        'AYzAGifenoCLcr/cAYyAGjffomBKZsCTAYy+FiefmlBKarBNAYx9EhdfkkBIaqAGAYx9EhdfkkAGVqCIAYw9FhdgjjAGVsFKAYw9FhdgiiAGUsEMAYw8FidgijBIWsEOAYv8FidgjlCIatFK' +
        'AYt8FhdgimCHbuEAAYt8FhcghmDGatDBAYr9FhdggmDIarBBAYp9EhdgflEIap87AZq+EhdfgmFKao62AZs/FjehjpHOdo7vAZqAFiehipIOdp75AZoAEhdfgnGJVp76AZpAFhdfgnHLap60' +
        'AZsBGieghoHOep5tAZvBGjfhlpGQfp3XAZwDHkghmoEQep4YAZxEIlghmpFRfp3cAZxFIkghloERfp3dAZxFIjfiinEQcp4bAZyGIkgjjoGUho6XAZzGJmimrrHVkp8YAZzGKminrsHUis/Y' +
        'AZzHKnjnssIUiuEXAZzHJmimqqGRgvFUAZzHJmimopEQgwETAazHKmjotrGShuESAa0ILokq1uJTivGSAa1JLpmt6xNWlvIWAa4LMrpx81QcqsHdAZ8ONut1k4Thu7J7AYRMItrzg4dwgGt7' +
        'AWPIHcfinuq9aJo4',
        '4AT4GW4MY4RV4ZS4ZP0YPlWMaTMeXJjaHcaMncGgeIadOgfIcdMZcOWaLddLgfIffImhEkhFigFfgIjgEjhEhfGhfGhgFifFgfHgeGgfHifFhhFjhFjiEghHghJljEkjEeiLgiJgjJjiFdgM' +
        'giIfiJbgNegKmiEhhGjgEfeLeeLfeJidHmdHqcJtcMpRNeAT',
        '/IU/KT/MT/OU/PW/QW/RW/SX/UZ/Vb/Wc/Xe/Ye/Zf/Zf/af/ag/bg/bg/bg/bg+bf7bf3bf0aewaetadpadlZciZceZbcYbaYbYYcaYdcZedafeafgbhibiibigcidchacgccgfdfidfleg' +
        'negnehmfhjfggfgefgdfhbfhaehcehfeggfggfgefgdfhcfhcfgcegcegbefZegWdhUdhUchWchXcgZdgbehdehgfhhfghgggggefgefheghfgggghiggkhgmhfnhfnhemhekheihfihgjhg' +
        'ihghhgfghfghfghhggiggkgfjgfihgihgihgjhfkhfjgejgehgehgehgehgehgeggfggfhgfhgfhgfhgehgeigehgehgeggegfegfegfegfegfdgfeffeffegfehfeigeigeigfhgfhhghhg' +
        'hhfigfigfihfihgihgjhgjhgjhgjhhihhhhhghhfhiehiehighihhijhikijlijmijliilijkijjijiijgijeikdikdikeikgikhikiikhikgilgilhiliikjhkihjfhjdgjdhkfhkfhkghk' +
        'gikgijhijgijfhjdhichibgibghaghZghbgheghhhhjhhlhhmihmihlihjhghhggggggghggjggkghjgghggfffeffeffeffeffeffeffffffffgefhefhefiefjefkefleemeenedoedpec' +
        'qebrdbsdascZtcYtaXsZXrXWpVVmTUjQThMReIP',
      ),
    ],
    [ // i
      register(130.6,
        'FCTmqu0y045vwenpilqgeZcs0//9/+7+76/67//////2LBRespwssrlhcUXcbZdZXQNUlz/44079+7491y8/////MBTcunwtusmjfYVddceaYSPUi096004/+/540w5/////NBVcunytvrni' +
        'gYTcdbfZYRPYh/53x02/+/55yv+/////NBUdtnzsuqmifXTbbZgYVQRfp94zxz4+8732wx/////9NBVfsoyruqnheXVaaZpZSQWg352xv248+70xs4////+2OBUftpzrupmgdUXYZYcXPQdg' +
        '93yxt57/45xvt/////74NBVfspyrtomgcSYYZYaWORmm+4wyu88/57xyy/////87NBUdsoyruomgdUXYZYdXPQjk76yyu78+68xyx///////NBSaylxturnjhZRccabeYRTlm1/45x/9///5' +
        '71//////NBRZukxstpmhfXTaaXYcTQThs/57y47////9188/////NBQZyjwstqmheWTZZXXdUQSgs/68v46////7177/////NBQY4jvssrmhdVTaZWVeWQPfl57420+////734/+////NBQY' +
        'zjutsqlhcUUaYUTeURScw783x47////615+/////MBQX+jttstmieWSaZVTfZTQdn896009+////129/////LBQWwjrsqvlieWOZYURZcTObh173zv359///6z67/+//MBQX/jtttslhcURZ' +
        'YUQcVTQdq/72y058////256/////MBQX0ksutvlidVQZZVSYaVQco593yy369///127+////LBQWuksurymjfWQZbWSUhWQbj274xw157///42+9////LBQXtkrtrymieUQXaVRUhXQbk274' +
        'vxz66///3089////LBQXwkrurxlieURXaVRVgYRcm+780z47+///359/////MBQXvkrvtxmidURXaURUfYRao585zz36+///35//////LBQWrlqvrznifVOYbVRSdYQXg/6410256///548/' +
        '////LBSXzlrwuwnhdTSZaWRWfaRdp7/8y649////6///////LBQXtkrwsymieTQXbVRTdaQak8/29y559///47//////MBRXxkqxtwmhcSSXZVPUbaQem870w60+7//9188/////MBQXulrx' +
        'uynhdTRYZVQTccPbi782x1277///46+/////LBQXrlqwtyohfTQXaXRVaeRai584x30/6///187/////LBQXqkqwsznheTQWaVQSZbRZh/8z0x155///277/////KBPXolqvszmhdUOXaVQT' +
        'ZZSZg670yw438+//157/////KBPXnkpwsymhcTOWaUQSYZRZg540vy1369//156+////LBRYqlqwuxmhcSQWZUPTZaRch84xv2155///196/////LBQYpkqwtymhcSPWZUOTXYRbg51yv113' +
        '49//1879////LBQYokpwtxmhbSQWZTPSXYSZh71xxx133///1669////KCPXmjpvsymhcSOXZVPTWWSWf322ww0169//2278////KBQXojpwtxlhaRQWZUPSXZRai522vz124///1959////' +
        'KBQXnjovsymhbRQWZVQSXXRWg363xx0249//0558////KBRXnkpusxmgbRQWZVPRWXQWf04yww1056//1668////KBQXmjputynhcSQWZVPSXXQUe/62ruwz37//x226+///KCRXnjputxmh' +
        'bRQVZTPQYZPVf/3xttyy25/8x30377+9LBRYpjpvuwmgbQSWZTQRacOWi92xuvyy25/3y3245676KCPXnjpvtymgbRQWZUPRYaOUe22vtuw017//w50779/8LCQXqjpuuvmgZPSVYSPQacNW' +
        'h/2vutzy15/5y5377898LCPYqjputumfZPSWYSPRadNYh/1vuvxy17/6w6z+6+9/MBQZuiqvutmfZOUWXSPSZYNao/3vtvz138/113766+87MBPZtjqvuumfZPTWXSQSbbNZl/2wtuz037/2' +
        'z34889/8KCNWnjpsrxngcSPVZTQSaaPRez5yvryy34//zz26/6//KCNWmjosqwmfcSOWYSPSZWPSd75xssvy05+/yzz779//LCOXripssulfZPRUXRPSbaNXj/5wtsyy17/6v1z586/9LCOX' +
        'sjqttvlfZPSVYRQScbNWi/6wvty017/6v10687/+LCOXsjptsvlfZPRVXRQSbbNZi44utuxz18/5t0z767/8LCOWqjqssxmfaQRUXRPTbcOWg/4wsux014/7x01576+7LCOWqjqsswlgZQQV' +
        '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',
        '/Of/Pg9Rg2TfxUfvWfuXftYfsZfsafsaetbevbexcdzcd1dd4dd8ed/ed/ed/fd/fd/gd/ge/ge/ge/gf/gf/hf/hf/hf/he/he/hc1ibsiboibnibpibribsjcrjcpjcojdpjepjfojgnjg' +
        'mjgnifpifriesiesieriemidhiddieahfYhgYgfaggeggihgkhgkifiifhieghdehddgdagdYgcWgcWgcXgcYgdZgdahdbhdfhdhidiieiiefiecieZifWifVhfWhfZhfehejhdjhchidfid' +
        'fidfiehieiiekiekifjifhifeiecheahdZgdZgdagdageageagfZgfZgfYgfZgeZgfagfaggbggcggeggfgggggfgfeggeggeggfghggheghcghZggXggXfhXfgZfhafhcgheghfgheghcgh' +
        'bfhafhaeiaeiaeiZeiZehYeiZeiZdibdjcdjeejgejifjifjhfiffidficfjcfjefkffkhfkigkjgkkgkkhklhkmhkohkqhkshktiksikrikoikkhjghjbgkXfkUfkSekTekVelYekcfkgfk' +
        'ifkjgkjgkigkigkjgkjgkkfkjfkifjgfjefjefjgejhejiejjeikeimeipeiqfiqfhnfhkehiehfdhddibcibcicbicbidbidbiebifbihbiibijbilbimbhobhqbhschuchvcgwcgxcgycg' +
        'ycgzbgzbgzafzZfzXfzWe0Ue1Se3Pe5Md9Ha/CW',
      ),
      register(262.4,
        'Akt3ykjtbnaqx1zuw372+tAc0uuhjkbij2/29+/////+AfptxoZlXiiy/y////////AentxlVjVhj16x92/8////AhluyjUnWji85723/7///6AfltxiRlWfev4w84/////7AdmswgOeTZeu' +
        '3w58/9///+Acns0fNbTVdm2u7//5///9Admt3fNcUUfk0u++++////Aelu2fNeVUgl3x4+//////Adnu4fPaVTig3x49//////Acku1eOaURiczx9999////Acjt2fOZVRiby0++//////AZ' +
        'ks2gPWWQgXtx2+6+////AZkr3fOXVQhZux9///////AYmp4ePVTPfWttv7469///Aaks2dMZTQgcxw6++7////Acls2eMcUSef5x/+/+////Adks2eMbVSgf3y///7////Abkr1dMbVRgd1x' +
        '///6////AajszdMaUQhczv///4////AakszdMZUQgbyv7//4////AbksydMaTRfc0w5/+2///9AajtydMaURgcyw7/+2////AajsxdMaUSgd2x5//3////BZjrydLaUQhczv4/+1//9/BYjr' +
        'xdLYTQhbyv0//3//+/BairwdLbTSef2w6//4////BZjrvcLaSRfe3w1//z////BZjrvdLZSRge1x1//z//8/BYjqvcLZSRge2xz//y//9/AajrudMbSSdh7y1//z////BYjqvcLZSRhe1zz/' +
        '/y//+/AYjptcMZSShg3225/0/+//BXjptcMaSSgg4307/1/+/9AakptdNcSUdi71z9/0/+/8AYjqudMaSSgf21y9/y////AZiqudMbTTff5yz//z////BXjpvdMYSRic2yz4/0/8//BWjnxd' +
        'MVSQgYx0x5/498//BWioubLYSQfazxv8/0/+//BYipudLZSRhe3yx+/y////BXiptcLaSRge2xw//x////BWiowcLWRQgazyv5/1/8//BWjovbLWRQgb0yu5/098//BXiptcLZQSgf3yw9/x' +
        '++/+BYiptcLZRShf4zw7/x99//BYiptcLaRSfg4zw//y+///BXioucLYRRhd2zv4/z87//BWioucLYRRhc2zu6/z98//BXiotcLZRRge30w5/y+8//BWjnvbLXRRhc00z3/4/7//BXioucLa' +
        'RRhe2zx7/z/9/+BWjovcLYRRhd20y6/3/9//BWiovcLaRRfd10w8/0/8//BXjovcLZRRhd31y6/3+8//BWiowcLYRQhaz2y5/5/8//BWinwbLXRRhbz0x5/4/7//BWinwbLYRRgc01x7/2/7' +
        '//BWinvbLaQRgf21y8/1/7//AXiosbNbPTdm6zz9/z/9//AbjosbSaObbv803//+////Abdv/iZlepm0/1////////AVjtygWsYntnxwwy/6//52',
        'ANTrVu2ds1H+VuHb8e+m6TAMOrVw9dv2M/bwGk/d9f4VALLrX1Ef26TAj144zhyg9UAMMtc+Jk+ChGv93E7lsyNVANNwhFOrHNuj7N7PDkx9QdAPMviDPmINwk8U9VVM8YJjAOKtg+OhEIuh' +
        'yRsQaJ0V3TANIqe6NdAEpdqKdEUEXJpDAMFoa3KY8AkXiBW4M8U5g+AKCmU0HT47eSV4RuD0H3WwAIAkPyGQ03ZQNyNp9uAlLmAI+hMvDKuySMIpHf0l4O+eAH8gJtBHrwNLFjwavitH2WAG' +
        '7eHq/EnuGJCfoUodmDtKAG7eGp+DmsFIBepSociCoIAH7eGo+ElsFIBdqPodeAkIAH8gLr+FptMHCivZtgpGuRAI9iPtAJuxSIIoyi2n9iAgAI8iOt/ItxSJJppj4o9k/gAH7hLq8FptOGEj' +
        'vbyiyX3TAH6gKp7DnrMEBhuYverOwSAH7fLp8EosOHEksaxgtRwUAI7fLp7ForPHFkuZyiuSvUAI7fKo6DmqNFCiqbxguTsTAI7eJm3CknKB/hoZuapQoNAH6dHk1/hlG+8elWpTcIhDAH6c' +
        'Gj0+gkE97dlVoQZGgAAH6dIl1BilI+8fpXsSfNkJAI6eIl0BhkJ+8eqXtShPlJAI5dIk0AgjI97epUrReMjDAI5dIjzAfiH86dpOpQdIhAAI5eIjzAgiI97frKqQfHiCAI3dGhx+dgE75dqD' +
        'mOc+e8AH1cEfv8acA31WqCeJa4U2AI1dFfu9acB31WsDfJc5U3AI2eGgv/deE65buHkNh+c+AI3dGhw+ceE65arFlNe9c8AI3cGgv9beD65ZoDkMb7a6AI2bCev6Yc831Tl+ZJUzOxAJ1aAc' +
        'v6Xc431Sj5UIOvHrAJ3bEev8ae841Wl7YJUzRxAJ3cEet8Zd930Vl8cHX0RxAI3bDdt7Yb81zUi6aGTwPtAJ2aBcu5Wa41xSh3WHQrHoAJ2aCcu5Wa41xSi4WHRrFpAJ2bDcs6Xa71yTj5YF' +
        'SrIrAI2bEds6Xa80yUj5ZFTrJsAI2bDcs6WZ80yUj4XESsJsAI1aBar4UY3yvNh1QCPpCoAI1ZBar4UY3zvMg2QDOoAnAI1aBar4VY4zvMh2PDQp8nAI0ZAar3UY2yuIg1NCPn4mAI1ZAaq4' +
        'VY3zvKg2PCOo+nAI1ZBaq4VY2zuJe1NBNm+lAI1ZBap4VY2yuKc1M/Ml9kAI0Y/Zp3UX1ytIczK+Kj7jAIzY8Yp1SWyxsCavG9Fg1dAJzY8Xp1RVywrAavF7EfycAJ0Y9Yo2SWzwrFaxH8Gh' +
        '4gAI0ZAZn4SV0vqIaxH6Jg9hAIzaBZk8RT2trIayH2NfDhAIvdDaiARR2ttJazW1RhIhAEniEXbGSP3ltMSnaRcdUmA7krDQNaTJ7fKLHzPYfGUr',
        '4AZ4LO4WI4aE4cE4eH4gH4iH0jIwiEriEnhGihJZdEacEZcGkfJriEoiGlhIjgKlhJniGmiIkiKfgGfgHjgKjhKhhIhgIlhIgiHhhIkhKniGihJhgIagERbLYcHdfEcfEVdHWdGdeGefFffG' +
        'aeEYdEadEYdEacEYcEabEZbEWbHVaIYZGdZJmaNtaLuOPbAX',
        '/DO/IN/MM/PN/RN/TO/VO/XO/ZP/aP/bP/bP/cQ/cQ/dR/dR/eS/eS/eT/fU/fV/fW/gX/gY/gZ/ha9ha8hb6hb4ib3ic2ic1icyicxibwibwibwibviatiaribpibohcnhcnhcnhdnhcmhc' +
        'jhcfgccgdbfdaeeZeeaeebeebeeaefYefYegZegcehffhifgkggmgfohfqherherhdrhdphdohdnhemhemhelhekhfjhfjhfjhfkhflhflhflhgmignignignifnifmifmifmhfnhenhemhe' +
        'khfihgghhghhgghfghfghfghfghhghiggjggjggihgihgihgjhgkhgkhgjhghhgghhghhghhhhhihhkhhlhglhglhgjhgihghhhghhghhhhghhghhghhgihgkhfmhfohfoieoiemiekiejhf' +
        'jhfjhfjhejheiheghfehfcggaggYfhWfhTehRehQdiRdiUdiYeibeicehdfhefhegheghdghcghafhYfhWfiVejWeiWejWejWejXejZeibfidfiffhffhfggeggegheghfghfghfghdghcfh' +
        'afhafhafiZeiZeiYeiYeiZeiaeibeiaeiZeiYeiYeiZeiaeiaeiaeiZeiYeiYeiYdiZdiadibdibdicdhbdhZdiZdiYdiXdiWdiWdiWciVciVciWciWciXciYciZciaciccidchfchichkcg' +
        'mcgocfqbesbdtacuZcvYbvWbuUarSYnPWhLTcGR',
      ),
      register(347.0,
        'Aesxkgrk1v/3+///Adjtebaaom6yw+31AfivaSZWnn733/42AhgvYSdYkr34z/92ArivXQaWao3u1/+zAqhvWPXSZrv2///6AthuTRUTXvwx+/6/AhhpTTScWyy///6/AfhpRTOcYvx4//9/' +
        'AehnQSNbXxyz//18BehnQSMZWwwx//28BeglQSMXUvxu//22BcglORLbWwvy//39BcfkORLYUusx//y2BbglNRKaUuvu//z7BdfkNSLZUsuw//z4BbfkMRJcVttu//x6BbfkKRJcVtts/+w1' +
        'BafjKTJcWuxp//u6BaeiJSJcWuzq9/u8BafkJSJeYu1r+/t/BaeiKSJcWuyr79v7BafiJSJfZvys//u+BZejLRJeWuvr76w4BYeiORKdWvus60v1BZfjKSKeXvyq/9u/BZejLSKdVuxr/+u/' +
        'BZekLRKdVtxq+6t9BaejMSKbUtwq//u6BafjLRLbUtxr/8s4BZfjJRKeWuut/4u/BZfjKRKeXuvr/7t9BafjKRKeXwtr/5w6BZejLRJeXxtr/2u5BZfiKSKgZwtu/5w6BafjJTKeZwtu/5w8' +
        'BZeiKSJeZvut/6u+BZeiKRJfXuts/5u/BZfiJTKeavvr/5v/BZfjJXLebyuw/5x8BZfiJXLfbyvv/7z9BZfiJTKgZwwu/8x8BZfiJTKgawvt/6w7BZeiKSJfYwut/7w5BZfiJTKfaxwv/9w9' +
        'BZeiJSJhaxvu/6v8BYejKRKgYuwt//w/BZfjJTLiZxtx/5w6BZfiJTKiZxux/8w6BZeiJULgYxty/6w5BZeiJVLhZxt1/6w5BZfjJVLgczt1/6w5BYfjJWMfayu2/8v8BYfiJYNgazr8/8z8' +
        'BYfiJZNeYxr+/4v3BYfiJZNfXxq5/6v5BZfiJZOgXxq//8x6BYfiJYOgXxq//7x4BZfiJYOjWxq8/5v5BYfiKYNjWyr7/+w6BYgiLXNjXy17//u8AVhfOzSuf/w///z8ASnpVkYxf/z6//y7' +
        'APiqYddeWghr52op',
        'ARLnERkuBKiQYPDbALCfHTkqzzuISaLdALCmNXt0bSCcoyx+AMBsQY16eT+ouy0HAPBxTY8+dQgltwBMAUB0VY//bMcdJx9MAcE4XZBAbLeUOv+DAeG7YdCDbSjTPxEPAeH8YeDGaUlJQ4QR' +
        'AfG7VdBCYSl+ZJOJAfF6Uc/+WPi8cFMFAfF5Ta97ULg5aALCAfF5Ta77SLh3Y8J8AfF3RZ44QIfzS1G4AfE2RY33OHeyS4G2AfF3QX23NFdxS3EzAfE1OVy1KDcsP2BvAeEzLTvyHAapDy/u' +
        'AdEwHRsuD8Xo3s/yAcEvFOpr+3Rlxj9zAcEuFOor81Qmzl+1AcEtEOnq70Olyj83AcEtENmq6zNkxi98AcDrENlo6yKkxd7CAcDqGNln8zKkwc5FAdDtGOor+1Nkwf4AAdEuHOqsA3Plxh66' +
        'AdDuHOqsA3Plyj75AdEuHOqrA3Pkxl63AdEwIPqtB4Sjzs6wAdExHPqwA4Uj4w7tAdEwHPpv/3Vj3x7tAdEwHPptA3Uh4x6oAdEwHPotA3Vg3v5lAdExHQpwA4XhQy6nAdExGPqxA3XiI08r' +
        'AdEwGPpu92Ui5w8qAdEwGPpw+3Uj4v7nAdFxEPq0+3Yk3x7mAdFxBQr1+4bkCy7qAdFwAPqz92aj/x6oAdEwCOox81Xhyt3iAdEvCNnv70Ugxq1hAdEvDNns6zTexo1hAdEvDNnt6zUfxo1g' +
        'AdEvENmu7zTgwn2fAdEuENmv7zSgwm2hAdEvDNmv6zSezo1gAeEuBMlt5xRb1mzfAeDtAMlq3vPY6kxdAeEt/Mlu3vQY/lxdAeEvANm15yTcEp1hAeFw/Nn36zUcDq2hAeFw+Oo571Tdkr1g' +
        'AfFw9Pp772Sdkq2gAeFv8Oo771ScXp1fAeFv8Nm660PZhnwbAeEu8Nl55zOVkkuZAeEt7Nj14yMSmiuaAeEp6Lhx2vMRufubAcDk3Kcr0sOOxbudAZGgwIWltqbJqxQZAYMdyDUek7UtmmHo' +
        'AaQEHBXfb/Qvkb9V',
        'IARIAMIAHIDIIIGILJMPMcVKiYEgZEdaGZaKfcFddHdfIceIehGfiFejGejHgkEdjHgkEdiHdgGehGehGdhHagKcgHjiEhhEegFffEigEhhFfgFihEnjHniGlhEjhEihEffEggEggEigEhfE' +
        'ffFddHgcElfFmfFmeFldEkdEicEhbEgZEeYFeWGeQIgCLlAQ',
        'AAGACHADIAFJAHJAIKAJLAJLAKMALMALNAMOANOAOPAPPAPQAQRAQRARSASTASTBTTFUTIVTMVTRWUVXUYYUcYVeZVgZVhaWiaWibXhbYgbYgbYgcZgcafcadcabcaZcaZcbZcbbcbcdcedd' +
        'eedeeddedceedfeefefffegfdfgbfgaffaffcffdgfegfeggehhehhehiehifiigiigiigiieiidiiciidiieijfijgjjhjjgjjfjjejjdiidiieiifjigjigjifjieiidiidihdhhdhgdhg' +
        'dhgehgfhgfhgehgdhgdhgdhgehgehgfhgehgdhgchgbgfagfagfbgfbggcgfcgfdgfegghhgihgjihjihihhhhhghhghhfghegheggeggeggfgggghhghighighjhhjhhihhhhhfhhehhehi' +
        'fhighihhiihiihhihhkhhlihnihoihoignignigmhflhflhflhfkhgkhgjhgjhhjhhjhhjhhihhhghgghgghfghgghhghhghgghfghfghfgigghighjghighighhghhghhgghgghghgghffh' +
        'ffhefhdfhdegdegdegeegeeggegiegjfflfflffmgfmgfmgfmffmfemfemfdmfcmecmedledledledledledkedjedjecjecidcidcidchdchdchccgccgccgccfccfbcfbcebceaceabeZb' +
        'eZaeYZeXZeWYeVXeTWeRVfPThNRjKPkHNkDMkAK',
      ),
    ],
    [ // o
      register(129.4,
        'HHDLVOelqtvsrqqmhcedctrnlqz7////////////////IHEIPMaiotzttqpphagdZoqjkmv8////////////////JIEIONcjosytsppngZdaXnmgimx/////////////////JIEIONejosxs' +
        'sppldYaXWniekn6/////////////////JJEHONejntvssppkdaaYYnlhpt/7////////////////KJEGNNcjorxsrpnlcVaVUkjfon98////////////////KKDHNNbkprwsqomkcUaUTjkf' +
        'nn959///////////+///KKEHNNcjprwrqnnjcVYUUjlgpo/2+///////////////KJEHNNdjorwrqnnjaVXUVjjgoo/1////////////9///KJEGPNfkousqpnmfWZUSbmkpm7y/////////' +
        '////////OICMcNhnpxspnmjaWVSYilpn9y+/////////////////NICLgMgmpxsomlgWWURXjlso/y+/////////////////NIEIVJZjmuqnllhbVZSRdmlnw30/////////////////MJEG' +
        'UJXinurnmkjZUZSRYjmnq+y/////////////////NIDIWJbkournmkhZVXRSdnnjz22/////////////////NIEIVJakournmkhaUXRSbmnjx21/////////////////MJFGSKWhmttpnlkc' +
        'TYRRUhkmm8v7///////////+////LJEGRKVilsvpolieSWRPVfjol7y5////////////////MJEGTKYimurpmljaSYQRWkoityy+///////////+////MJFGUJYimurplkjaRYPSWjqjxxy/' +
        '////////////////MIEHVJYhnvqpmkjaRXPUYkri1v0/////////////////MJFGTKWhmurpmljbRYPTVmpjxuy/////////////////MJFGUJWgmurplkiaQXOUVmrj2qy/////////////' +
        '////MIFGTKVgmtspmlibRXOUVnqj3q0+////////////////LJFGTKUgmtspmlibQXOTUkqk0s0/////////////////LIFHSKVhmtspmliaQWOVVmsk8r2/////////////////LIEHSKYi' +
        'murpllhZRVOWXqwj/q6/////////////////MIEHUKYinurplkiZRVOVYmxj6r5/////////////////MIFHTKXhmurpmljaRWOVWorl2p2/////////////////LJEHRLUimrvpnlhdPTOS' +
        'Vhnmqwz/////////////////LIEIRKZhmtspmkiZQTMbXptk2s2/////////////////MIEITKainvromjhXRSNbaqvl3s3/////////////////LIEHRKXhmttpmkiaQSMcXprl1u1/////' +
        '////////////LIEIRKXhmstpnkibPSMZWlpkzuz/////////////////LIEHRKZimurpmkjbQTMaXrqk3s1/////////////////MIEHTKbinvqpmkjZRTNZaoqk2q2/////////////////' +
        'MIEIXJbjovqomjiYRSPbfprl3w6/////////////////MIEHTJajnuronkkZRSOZamnkxp2/////////////////LIEHRKYimtsomljcRSNWZmkmrty/////////////////LIEHRKZjmusp' +
        'mlkcRSOWamjlrsz/////////////////LIEHRKakmvrpnlkcSTOWboikrr0/////////////////LIEHSLbkmwqpmlkcSTOWbnjjuq1/////////////////MIEHSKbknwrpnlkcSTOWcmkk' +
        'ur0/////////////////LIEHSKbkmvronlkcTTOWcojjury/////////////////LIEHRKZjmuspolkdTSOVbnikrtx/////////////////LIEHRKYjmuspnlkdSTOWanikqsx+////////' +
        '////////LIEHSKakmvrpmmkcSUOZcqkkwqy+////////////////LIEHSKXilusonlkdSUOXbojmpuw+////////////////LIEIRKVilsupnmkeSSPSaiiolzv8////////////////LIEI' +
        'RKXilttpmmkdRTOWbljlpwx/////////////////LIEHSJXiluspmmldTVPXcplmrwv/////////////////LIEISKWilusqnmkeTUPXboknqxw+////////////////LIEITJYjlvqpmlkb' +
        'TVPYdnmmvty/////////////////MIEIVJZkmvqpmlkbSVQYenomyt0/////////////////LIEITKXjlurpmmkcSUPXcommutx/////////////////LIEIRJVilsuqomleSTQTbhjnpvw8' +
        '////////////////LIEJRKUjlsuqomkeSTPSbiiqnxu7////////////////KIEJRKVjlsuqomlfSTQTbjjqnyu7////////////////KIEJRKWjltuqomleSUPWblloqxu8////////////' +
        '////LIDJSKYkmvsqnnleTVQYconnxwu+////////////////LHDKULdmnwrqnmkbTWQYentoxwy/////////////////MHCNZNfpqvsrnnjbWVSaiouxvz6/////////////////MGCSYPfp' +
        'qvtpnlhZWUUckpt5z27/////////////////GHESVLc1wyvonnkdYebmppq0y/0+////////////////',
        'Am9Mr/Q0TvV0QrJmBTqBRoNm3JcwMwKoNnIanMk+Zd8+Ap/QuDS4a2e9Z3SxOg6Rkxc0DWk5Z+c0KzDg8ayFXmEeArBUxFX9h+oImCgBevKhxFtCTn2cCY1VA2CTyIg2HZLgArCVyHbAkCtL' +
        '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' +
        '+7JoIqGRqHn+U7h6AtGc9bmS4YCnGlGoDWw8bzS7HzEc97IkHmDOnDm9Q4b2AtGc9alS3YCmGkFoCVv7ZxR5HyDb+4GkGm8MnBk7O2XyAuGc9alS4ZFnImHqCWv8azR5I0FdA2HpHrDNqEn9' +
        'R4Y1AuHc+ZmU5dIqLqLuFayBd5V8O5KkE4L0SyFSvOvGZDeLAvHa+XoU6hJrLrNtDbxEd+Z8Y6KpH1P4V2/SxTwHcFhNAuFXAToT4fFmHmJo+YsBa+b3V5HpcyR5V15SwTsCh/iPAtCRDMjN' +
        'xV6X5W6XpCPl7XFs3ctGtGs/mwBe/e6O2HyRArCITGbIpKuJpDrQ5EQlyMOrBexFtNsNslCT3EyLISBP',
        'bGuRRVRULWXNVZQOaOLaILbIOdKneY2jM2lP1kRqjGzjJvjNbgNYeUjhJkhGohLghHigEegNcfHdgIjgKkhMegNRfJegQjiIagHXfIdfMjhJqjIgiPYgHagEcgJghJfhLdgLbgGagFfgLZgM' +
        'TeJZfHcfJbeIifIkfIbeJScGQcEScHXcNebPobU0dT2gc2Ao',
        'bQSXSTUTTSUTQVUPWUPXVPYVQYVRZWTZWUZWVaXWaYVbYVbYUbZTbZRbZPbZOcaMcaLcaKcaKcaJcaJcaKcaKdaKdaLeaMeaNeaQeaVebcebmfbxgb6ha/ha/ia/ia/jb/jc/jc/jd/je6je' +
        '0jevjerjepifqifriftifwieyiezieziexieuifrifmhfghgbggXfhVghVghXfhbghfghiggihhjhhkhhjhhjhhkhgmhhnhgnhglhhjhhhhhfhhfghgghhghhghggigghegidghcgicgibgi' +
        'bgibfibgibgicghcgheghgghighkghlghkhhjhhhhhghhfghdghZgiVgiSgiQgiSgjVfiZgjdgiggijhhjhhihhghhdgibgjZgjYfkXfjXgjXfjYfjZgjbfjcgidgifgiggijhilhhohhpih' +
        'pihoihmihjigfhhchhZghYghYghYghYghZghZggaghaghbggcggcggdggehgghghhghhgghgfhfdhgdggdggcggcggbggaggaggaggaggaggaggaggbggcggegffgfegfcgfYggVggTfgSfg' +
        'SfgTfgVegXffYffZffaffbgfbffbfebfebfeafebfedeeffehfeifekfdkgdjgdhfdffedeeaeeYefVeeSefRdfQdfQdeQdfQdfQdfQefQdfRdfSdfTdeUdeWdeXdeZdebdddddfcdidcldc' +
        'ndbqdbteaweazeZ1eZ3eZ5dY6cY7bY8aY9YY+WX',
      ),
      register(260.8,
        'GCOKummgeahht///5/////HBOTnmhjYaei1///5/////HBOYknhgTaXn14//77////HBMWlnifQYUk55+/1/////IBKYmkjfSYXl5+8////9//JCIYnjicVUdr0/6/+//9//IDGZlhhbVPbx' +
        'x67++/////HEFXmhgcUPbsx765//////HDGYmikdUPfwx/+6+/////JCJYnjkaSPbt1+8/4//8//JBMVikjdPSTq/+6+5/////JBPTfihcSQWp/+z/1/////ICMVlgfWSKiw6x135/////HC' +
        'MRejhbRNXt+4z/4/////FEJSfggaOMfx9y074/////FEHUkggYOMrx/uxx7/////FGFYlfhZPNs4/s0v//////FFGWlgiZOOn0+v0y5/+///FFGWmhiZNOqz/uzz6/+///FFFXniiZOQq0/w' +
        '1y4/5///FEGWkiiaNTmy/z113/5///GFFXmihZNTm0/yzz4/4///GFFYoihYMTo1/y0w4/7///FEGWkihaMRkx/7z23/2///GFFXmhgYNUqz/2xy6/+///FGEYnggXMRt0/vwr/+////FHFY' +
        'mggYMRs1/xws9/////FFGWmhhYMSmy/3xw+/5///FFFXnggXMRty/xws8/////FGFYnhgXMTsy/xzv9/////FFFXnhgYMUpx/yzw8/////FFFXnggXMUry/xwu4/////FGEYnggYMTty/vzw' +
        '//////FFFXohhXLUqx/xyw8/////FEGVlghXMUpw/3y14/8///FEGVmggWLTsy/yyx489///FGEYlfgXMUqz6rwt/z////FGFXmffWMSqz8rwu/4////FEGWlghYMUnu/zuy299///FEGVkf' +
        'fXMTov/xtu47+///FGEYlffXNSsx/tur+2////FFGXmffXMTow/wvt43+///FFFWmggXMTqu/www48////FFGVlggXMRpu/ywx686///FGFXlffXLSrw/vvv83+///FFGWlffWMTrv/vvw68' +
        '+///FFHVkggYLSqt/ytx3/5///FFGWlffXMUrv/wvw4+////FFFXmffWMTvx/uwv94////EGGXlffWMStx7vwu85////FFGWkffXNTtv/zuw6+////FGFXlggYNTqw8zwu75////FGEYmggX' +
        'MSsz4ywv/5////FHEYmggXMStz3zyv/4////FGFXmggXNSry63zx//////EHEYlggXOSvx330y//////FHEYmggXNSty00zw/9////FIEZnggXOSuzzzyx/2////FJDbmghYOSq2v0zz/2//' +
        '//FJDbmhhZPSu2x20w/x////EIEZmihZPQt0z21w/3////CHHXokkiQSsy+r////8///BOKhuxp0jjx6/w/6//8///AVWcjsyndXqlquqt10+/4v',
        'Aa3BlKsFo1ObzJ3iDcpCsjAa58nMtKo4Lexa8gDJwSmFAa78oTwPq8LgthNe8M4aoQAc/Ctd4YvFQqyqhYAP/uweAcBGxh/fxLRwu1mLEJRxJsAbAH0h/fwIQug7kHD3LoIsAY+H0e9esCMo' +
        'S9c+6vCcC1AY+Hze+etDLmT/a/7vCYDOAX/Fxd8aqBDeT7T6/q6Q8XAY9Bsb2Vn63TMxIq6WuGjHAa8Arb0Vp44SIwIk+LyLcBAa8BsayUm02R/vGj8GyMbBAX7/qXwSfttM2u9glXrAa5AY' +
        '7/nXvSftoJ2v5ckhk7GtAY+Dpa1WjupT61EhuavE7XAV9CrZ2WhpqSvyBikXo8jSAT9CtZ5WjozUrzDljbn5lVAT9CrY3ViosStx/hhXl2gAAT8BqY2VhntSsx/ghVh1d8AU8CqY3WjowUwz' +
        'BhkWg1e9AV9Dqa5aoqzY13Gmsbl4hAAV+Fsc8dst3e68MrxhpDsIAU+Esb7bqr3cS4JotehCoFAV+Erb6crq2b44Josdf+kAAV+Fud9esu4gO/PtzujEqIAU+Fxd9cqtAhc+Pq0vnFoLAT+F' +
        'wc8bqt+fE+OqytjHrLAT+Dtb6apr5b78KoufcBmDAT9Dtb6anq5aH6ImseeEnFAT9Dua6Zmq5bR6IlrfeElDAT9Dta6Znq5bH6InsldBkBAT9Dub6anq7cH6JotmiElCAT9Evb6Zmq9cQ4In' +
        'shhFmEAT9Eta5Zmq5a+3HorfbBiBAU+Erb6anr4Y+4HpsfbDiAAU+Fub7ans9aV3IpsjgJlDAS9Fxc7ZlrDcY1JorllPsMAS8Eva5Xjo9YW0FlnjiLmAAT8DsZ4Xko2V82Elojg8d6AU9Ftc' +
        '7bns7aA8LrypqLsFAT8Evc7ZmrBaA4JoumoKsKAT8Dub5Ymq+Y83GmrkmKuAAT8Csa4Ykq4W71Ejpif8i5AU8CsZ4Xjq4V30DineeAm9AT8Cta5Ykq7X40EjohiDnCAT8Cta5Zlr5YQ1Ekph' +
        'hEnBAU8Dqa4alr0XQ0EiqhdAlCAU9Drb5amt5ZW0Ejshd/k/AU9Dtb5amt7aXyEiphhAlAAT8Dta5Yls5YXxChpliBkBAU8Dra4Zms6YYzEitojAi9AU8Etb5ant8aZ0FiuolBkAAT8Dub5a' +
        'mt9cZ0GitppAnFAT8Dtb5Zms6aZyFhsqo1l+AU8Esb4Zks5ZZvEftpW5f8AU8Etc5alt8bbwGhxrVAlCAU8Fvd7bmu/ddwJixqjFrMAU8Fxd8bnuDfexLjusoJwSAT8Gze9couJigyOlutsT' +
        '1cAT9Gzf+dpwJjgxOo2xxg+hAU9Gxf+cowAggnNq0zrb8eAV8Gue8alv1djiQpsrhN2XAS8BiZRakx6c1weMXecO6OAN8UTHWqg/+Q/5bRUifa9T',
        'JAcJEUJORKSPZVPrXQ0YK0YKsaKghNJiJOiNimKJkMTeNngHygLkgIlgEihIXfGdgNiiIXgHbfMrjLpiKdgMkiGmjFiiJihIojFghLZgHfhMsiKpiJagPbeMohHgfKhhHgfLkgGgfKafIdeL' +
        'lgJieJacIfcLleEkdFdcMfbLkcGodHrfJpdKhYOYQPPGTLAc',
        'AHTAJTALUANUAOVAQWARWASXATXAUYDVYGWZKWZOXZRYZVYZZYZdZaiZanabrabuabxaczac0ad1ad1bd0bezbeybewbeucdscdpdeneekfefhdYhdRicMicJidJhdJhdKhdOhdWieejfijh' +
        'ikhekhXkgPkfJjfHhgIghNfhTfhZfhffikgingjqgjthjwhjygjxgiughpghlggjggjghkghlhhlhhkhhjhgihgfhfdgfagfYffWfeXffZgfdggghgiigjigiiggifdhfahfXggVggVfgYff' +
        'bfggggkhgohhrihuihuihshhphhlhghggfggdgfdggfggiggkhhmihnihnihmihmihlhhkhgihgghgfgggggihhkhhmhhnihoihnihmihjihghhehhchgaggZggYggZggcghfghkhhphhrhh' +
        'sigrigqihpihphhphgmhghhfagfVfgUfgWfgbfghfglggoggoggnggkgghgggfghgfhgghgghggghggggfgggghighkghlghkghjfhifghfggfgefgcfgafhafgafgbfgcegdfgefgffgifg' +
        'lghnghnghmghifgffgdegbefbdfbdfcdfddffefhegjfgkfglfglfgleglfgkegieghegfefddfcdebdeddefdfgdfidfjdfkeflefmefnegoegpegqffrffrefrefqefqefpdfodfmcfkbe' +
        'haefZedYdaXcYWbVUaTSZRRYQOWPMVNKTMHQKDO',
      ),
      register(346.2,
        'Abmrtmolv/5/3/7/ALdhvncy1//48///AKdikhYm8/57////BJbkicYl0/719///BJcljbZmx//46///BJbmjbXnx/+34///BJbmjbWmx9/48///BJcnjcVnv//5////BJeoifUmw/73////' +
        'BJeoifSiw/33////BJeohfRix/z0////BJdlggQiw/z2////BJckgfPhw/13////BKcjghPhw/14/+//BJepiePjw/34////BJfriePjw/13+///BJfpidOiv/22////BJericPix/14////' +
        'BIhrjePiz/189+//BJfnidOlx/52////BJflhfNky/62////BIfnheNjv/8379//BJelhfMnt/825///BJemifNnu/605+//BJemifMmv/7279+/BJfmhfMlu/606+//BIfpidNhv/628///' +
        'BJfmifMku/8z88//BJemieMju/60+9//BJeoieMjw/62+8//BJenieMkw/50/6//BKemhgMkv/4z/8+/BJdmigMmu/2y/7//BJeoifMiz/4z74//BJeojgNjx+6z75//BKemihNlv/7285//' +
        'BJemihMmw/7286//BJenihNky/6286//BJeojhNiy/7176//BKenihMgw/70/5//BKenihMgx/80/5//BKeojhNex/70/6//BKeojhNex+60/7//BKeojhNey+60/4//BLenjhNcx+4y/7//' +
        'BKepjhNdz853/3//BKeskgOhx756/1//BKepjhNdx901/2//BLeojhOcy/20/5//AMeoihOZv/zx766/BLeokiOdu/01/6//BKepkiOhv9y491//BLenkjPfu+0295//BKeokjPhu/2385//' +
        'BKenkkPit/z378//BKenkkPkv/1667//BKfnklPkv/057///BKfnllQov/1859//BKgnmnQox/3846//BKhoomStx/8846//AKjvrtXvv///////ALopr/fq2/+/98//ANat55lw9///////' +
        'AXr200xoyy3z/5/4',
        'AbX9Tmt2wtoDiZxbAcY9ZywEsuMAk90ZAcd/d+2Kf3Oti+OUAdiBhC9ReSVyaAMUAdlDkGCWibd1cAKdAdlDkHDVicj1e8OiAdlDiGCRfbmybz8jAdkDgEBLbajvXt1jAchAc+9BUUZoShqP' +
        'Acc6Y449OLSjOXgHAba3W126LHOgONZDAbY0TyzzFEIZM6S2AbXzSwyvEEEW3zKzAbY0SxzvDFEW4zJ0Aab2W137HGMeAFP3Abe7Z45AKHSjGSW7Aae6Z34AKGRiERU2Abf8a45BLIVlGUa6' +
        'Abf9b66EPMapJXk9Abc4X229JJRi+RZpAaa1U013FIJf4LPpAab2V007HFJd2JQqAaa1Uz05HCHc1IMlAaa1Uz15HAIe3INmAaa1Uz25H/Kd2FQoAab2V028HANe4HSqAac3X23/JDTh8NVs' +
        'Abc3X13+ICSg8OYoAbc3W13+HBSf6MUpAac3X23/HCSf8LTrAbc3X239GBOc7MUmAbb2W145EAMa5MUiAbc3W156F/Oc6NUlAbd3Y35+JBRg+PVvAbd3X259L/Rh9OTyAbd2V043J8Nd4HMw' +
        'Abd2Vz31J8Nc4HJsAbd2Wz31L+Nd4IKrAbd2Wz4zM+Md4JLtAcd2Vx3wL9Ka1IKtAcd2Vx4vM+Ka0KMoAcd2Wx4vM9LazNMnAcd2Xx5wN/McyOOrAce3Xy5wNANc0QPvAce3Xy5wNANczSQp' +
        'Acf4a17zSFRh4WWpAdg5d492WKVmHZaoAdf4a18zTGRfwVTqAdd3Xx6vP/NZoNHjAdc2Wv6tP8MYlHEhAde3Yy8wUCRcxNMpAde4Z09yWDTf3PUxAdd3Xx8vU+QbzLOrAdd3Xx8vV+Ob0KPm' +
        'Add2Wy8vX+Od1JPlAcc2Wy7wY+Ne2IOlAcc2Vy7vX8Le2HKkAcc2Vy6vX9Ke1EIjAcd1Vz6wY9Ie2HHiAcg2Y272d/Ij6VvhAdo9d/+Jn8Lk7QZWAdyBfHCP15Uk4IWwAc57iODT1LYh3NNf' +
        'Ab63lBAb0NBW5Z/f',
        '2AS2HM2TI2YG2bF2cF2eG2eF2eFrhHpjFghEdgFbgGmkEsmInlErlHtnJjjEdiGgkEeiFfjEdiGejFlkEgiEfiEiiEfiHbgKbfKhhGhiFdfIdfIffGggGceHbdHcdGddGedFcdGhfElgEffF' +
        'abIUXHdZGgcEZYIZYHaYHaYGaXHbXHeWGmVHvWJyVJrHLeAP',
        '/DW/HW/KW/NW/QW/SW/UW/VX/XX/YX/ZX/aX/bX/bX/cX/cY/dY/dY/dY/dY/eY/eY/eZ/eZ/fZ/fZ/fZ/fZ/fZ+fZ8fZ6fZ3fZygaugatgashashbrhbribpicniclicjhcghcdhdcgdcge' +
        'dgedhechebgecheehehhekiemjeojeqkfskfskfrkfqkfokfnkfmkfnjfojfrkfvkfxlewletlepkflkfjjgjjgjjgiihfihdihcihdihfihgjhgjheiheiieiigiihiihiifiidiidiidhj' +
        'dhjeijeijeijeijfijgijiijljimjiljijijgijeijehjehkfikhikhikiijiijihihhighifhifhiehidhibgjagjZgjagjbgjcgjegjghjhhiihiiiiiiihiihhighifgiegidgidgjdgi' +
        'efiegiegiegifgiggigghgghgghfghefieficficfibeiceibeiceiceiceiceiceideideidehdeheeheehfehefheehdehdehdfhefhgfhhggjggkgglgglggkggigghggfggefgdegcdg' +
        'adgYcgWbfVbfVbfWbfYbfabfdcffdfgdfhdfgdefdedcebceZbdYbdYbdZadabdabeabeabdabdbbdbbdbbdbbdbbdabdabdabdaadbadbacbaccacdacdacfabgZbiabkaamaaoZZrZYtaY' +
        'vZXwZWxYWyYVyXVyVUwUUuSTrQTnNTkKTiHSfCS',
      ),
    ],
    [ // u
      register(130.2,
        'HCIXcVmrw041zyuqilkozzttzu09////////////////JBNVdZmtw3211yvpfght0untut1/////////////////JBOUfYnsv411zvulhemu0to/ts3/////////////////KBNTeXnsw211' +
        'yvslfemuuuq01s6/////////////////KBOSdWorw011zuqjccmzuvuw4v8/////////////////KBMSbVmruy1zytpjaciuqtt20s29////////////////JBKTXUmqvx1zvqohacisstu8' +
        'xvx5////////////////JBJUXVlqvxzyuqofaciqrwv6vux5////////////////JBKVYXlrwy1zvqmfZcktqux4zu0+////////////////MAQVfZqtw11xtqgYbjsou/yww6//////////' +
        '////////OAQXfaqtw43xuqhaaioou/0zx9//////////////////LBNTeVnsuzzwsojXbYlkpx0/tz8////////////+////KBMSdSnqsyxuqmhXaWijntz2pv4////////////8////KBKS' +
        'aSlpsx0vrnjbYWckkq7urt3/////////////////KBMSdSnqszxuqmhXbVhglsx7qv4////////////8////LBMThTost0xuqngWdWjglvv8qy6////////////+////LBNTiSnstzyuqmgV' +
        'fXlhmyvzt08////////////+////KBLTeSmqszyvpmhWcWgghq0yqv4/////////////////KBMTgSnsszxupmfUdWlgjux3rz7////////////+////LBMUgRmsszxtomfUcWmgkxv0s18/' +
        '///////////+////MBNWfPorsxwuondUaZjilyuxt4//////////////////LBMWfQkssxwtoldUbXkhkwuzv1//////////////////LBLUgPhosxxtpliWYVjgity3tv8////////////8' +
        '////JCJTbQcmrvzuqliZVVchgo7uts2/////////////6///JBKTdPhnqxvtokhVYTjfisy3rs6////////////5////KBKTdQioryvsokgVYTkfktzzqw7////////////4////LBLTeOmp' +
        'tywsplgUYTlfoxv7vx////////////+z////KBKTdQkqsyvsnlfTYTjeqyt/s0////////////92////LBLVgOmqtxvsomdUZXhio0swx2////////////78////LBKTdNfmryusomgTXTkg' +
        'ruv+uv/////////////3////JCJSdOelqxsrmleRXTjgmts/sw////////////+0////KBKSdOgmrxtsnmeRXVjjkvs/vw////////////7x////LBLUgNhnrwttnncSXXjoixq1yz//////' +
        '//////71////LBLThNgnrwttondSXWknhvq7xx////////////92////JCJRcOckpxttnmfSURjngotztq2////////////62///JCKRbOdjoxtsonfTUSlphpt0us2////////////65///' +
        'JCJScOdkpxttoogUUSkphouytr1////////////52///JCJSbPbjowtsongTUQkqgnwwut0////////////61///JCJSbObjowssoofTURkqgmwvts0////////////74///JCJSbObjoxts' +
        'pogTVRkrgmwvus1////////////96///JCJSfNelqvtrnmcQYVonfrr/vs8////////////5////JCJSdOdkpvsqnmdQXTnnfot6us5+///////////16///ICJSbOckovrqnmdQWTnofnvz' +
        'tt3////////////26///JCKSdOckpvsrnmcQYVoogou4wr68///////////19///JCJSdNdlpurrmlbQWXmngrq5tw7////////////4////JCJScOdlpvsrnmcQYVmngps9us7/////////' +
        '///1////ICJSaOdlowsqmlbQYVmngou0ts4+///////////39///JCKSbOelpvrrmlbQZWmmgps7tt9+///////////0+///JCJSbOelpvsrmlbQZXmmhqr9tt7////////////2////JCKS' +
        'dNelqwsrnmcRXXmmhpq2st6////////////28///ICJSaPbkowuromeRXSkmjmxssr19///////////44///JCKSaPbkoxuroneSWUjnjmxrrv0////////////46///KBMSeMhlqvrqllbQ' +
        'VYmkhrp6uq/////////////1////LBLSeMhmqwsrmlcRWXljjrr/ut7////////////2+///LBMSdMimqxsrmkbQVYlikrq7tr8////////////5+///KCKRaNejowtrnmdSVVikqpytrp16' +
        '///////////65///JCKRaNejowurnldSUWikqpxurp17///////////66///JCLRZOfkoxtrnlcRVXjkqrwxsq26///////////78///KBLRbNjlpxssmlbQWaliput6tr58///////////6' +
        '8///LBLScMlnqxtsmkbRWbmhoxs2wv/////////////7////LBLTeNiorxtsmiaTVdkhp2szyz/////////////+////KCJVhNgnsvvqkgXUSfijq1t4wz//////////////////GDIcjRg+' +
        '644wurikZsx158//////////////////////LBOYkcku0554z3lqm5578//5346//+//////////////',
        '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' +
        'CSwT1F2tqAPvtExW34P3c4cp8ZM8Ar2eCisXApOwSyVp/QuPwExnm7QrgAjLv1IuFoMesFlEAr2fCitYAoPxSzVq/RuQxFz3o9SvwDgJknIxLqPixLngAr1gBjsY/kOwSxUs9PqPwDz9pBRy' +
        '9BjJeKMuJlLjwIpXAr1hBjsZAkPwSxUt9QrPuE0AsDT1CDmMd8euLmLm0MpWAr1hCjsZAlQxTyVs+QsQvE1/rCT1EFlLSvhyNnPn1NlcAr2hCitZBoSzV1WsASxTxI39tCW1fHqUIwe1RuVq' +
        '7S0mAr2gCgsYApPySzTm+PwNsGwTo7UwbCpRbNVtKtQk4ODjAq0c/cnT7jJtMvPf8JuFlAmMhwNlT1fVPH3b2XyHdzjeAnvX7VfKvT2StMnxLX8NuIsSlvPGJ1iaOC0IsPpCTo2xAhpb/evH' +
        'uTzSrJlyIeCT0RwbnwQFRHmYNeT+SNj6Mc95AgqvLywEIb5VoEefy5WaRZvYh0MFaKmWajGtI2c6o+fC',
        'VGlYMOaNJYNITMHJLLIMJIPGITN3XL3dJecKbYFSXHdYJjbFjbGaaFjbImdFxgFviEggNRbJgdIifIlgGnfGxjGjiLigHngJukFojJafIcfKahGXgGXhFYhJjjGekFbiGdiEgiIbiGbhGeiE' +
        'giHfjGUfEWfHjiHiiKfgIVdEVbEZbIebJlbJscLxaR3Ga3An',
        'VPSVQSVRSWRSXSSYSSZTSZTSZTSZTSZTTZTTYTTXTTWTTVTTTTTRTUOTUMSUJSUGTVDTUATUATUAUUAUVAVVAVVAWVAWVAXVCYVPYVfZVuaV4bV+cW/eV+eV5eVzeVseWjdXedZacaYcaabb' +
        'bbabbaabaWaaSabRabTabYbbdbbhcbicbjcbidbidbjdajdajdbhdaedbcdaacbacbcccfccidckdcleclecmecofcrfcugcxgcxhcxhcwhcvicthdqhdmhdggdZfdTedQedRddVdeZdedee' +
        'gefhffhffhffifflgfngfngflgfkgfkgflggngfrhfuhewiexievierifmigjihghifgihgiigijgjjgikhhnhhrhguigvigujgtjgsjgqigoihkihghidhjagjYgjYgjZgjcgjdgjdhjchj' +
        'ahjZhjYhjXhjXhjXgjXhjXgjWhjWhjWhjWhjYhjbhjehiiiijiiiiihjigjiejicijbijbijbijcijdijdiidiidiiehigiighifiidiiciibhiahiZhiZhibhichidhidhidiidihdiieih' +
        'gihhihhihgihfihcihYhhWgiUgiTfiTfiUghWgiZgidhighijijkiiliikiiiiighighiggifgidgiZfiXehVegVegVehVdhVdhWdgWdgXdgYdhadhbdhcdhedhgdhidgkdgldgndgpdgqdg' +
        'sdgudgvcfwbfxafyZf0Xf1Vf3Te4Qd6Nc+JZ/EX',
      ),
      register(260.4,
        'AhXj1nielc78zn7vnnp0w1APWdrqjbnh2///////////ANSftneWbZq////+4/////ANPfsndUWWu///853/////BNNfuoeRUU0/6+308/////BNMjxoeRSU2/4/55//////BNLjuofPST/8' +
        '0885//////BOKgunfORT//2/87//////BPKfungQQU//1+89//////BNLcqlhRPU1/0824//////BNLbmlhVNVt+6854+/////BMKZpkfPPZ7/y+25////8+BNLZpjfQNW6/u903+//+57BM' +
        'NXmjgTMUz/v927///789BMMXnjgUMS1/r/06+/8354BOLZqifSMR/+p7z69/6655BNMXojgUMT2/q718+/5265BNNWojgSLS1/o814+/3z42BNMWoifRKT2/m6y48/5153BNMXpifSLW2/n6' +
        'z7//6475BMNWnigRKU19q6047/4z41BMNVkjgUJUw/q3z26/1v21BMNWjjgVIVv+r0z45/5z96BMLWmifTJW2/n6z46/4y73BMLXnigUJVy/n4x25/3y62BLLWkigWKVw9rvy47/4x86CLLW' +
        'lifUJVx/pyx36/4x85CMLWphfRJV0/m6y37/30+5BLNVmieTJUy/p4z39/8z/8CLNVjieVJUx/p1y35/81/8CLMVmhfTJUy9n6x04/8z/5CLMVlieUIY0/o6y27/7x/6CMLXohfSJW2/m6y7' +
        '+/90/7CMLXoidSIY2/m5y46//1/3BLNVjidVIWw9r2z47//1+7CMMWmhdSIYy8n7y44/9z+3COMYogdQIV39p5x45/72/4CMNWmheSIV07myx25/71/6CMNWkhdTIW08nxx25/6y85CMMXmg' +
        'eRIV0/m2x55/81/+CMMVjheVIVv/ovyz9/627+CMMWjheUIWw/nvy3//72/+CMMWlgeSJXx/kuz59/82/8BNMWngeQJW1/kwy38/67//BNNVlgfSJXy+kw039/4z//BMMVlheTJWy/kwz4//' +
        '4y/8BNMXngeQJW0/mzz69/41/7BNMXngeSJV0+kvz5//74//BMMWmgeSJWz/kvz7//94//BNNWmgeSJVy/lw05//53//BMNWlgeSJWz/lvz6//84//BMNWlhdTJWx7kvy58/6z//CNNWmhdS' +
        'IWx8jtz6///3//BNNXngdQJW19ksz8//51//BNNWnhdSIXz6hrz9//60//BMMWlheUJY08isz9//72//BMMWlheUJYy8jt19//6z//CMMWkieWIYy8lu3////2//BMMXmhdTJXz7ir1+/883' +
        '//BMMWogdSKT23hr2//+86//BMNTqifXOVz6k0////////APOYrwjjXd8/1////753//AUfbxzuwhk/+0////581//AbeZoj1vZh11v7w17xklxt',
        'AdET3qKi3Fe2Vy5QrZr/4aAdET2pKj2GSIoj3Xm2b+0WAdET1rKm3HOM5e1Ws/bIBRAeEV6uOt7KTQEkEfuGcMKVAfGaBzV1CRbXLtRo9ZfAdsAgGfH4a5FUehS2XvOc0ng2AgGiK7c6EUjp' +
        'W5ZwSflfoDAfGfJ6b3BQnkV0XpMNgHnBAdGaE3Y08LalRtPgAHYAiFAcHX/0W06IWcPjJb4MIvKiAcJX/1Y29JZZRgMe7RItNlAbKX/0Y27JaaOhKd3hGnGhAZIU7xVz3ESVGcBVvm+a7XAY' +
        'GS3tRx1AKO+H3MnjxKtHAYGR3sPw0AJP6LzJldvHpEAXGR5tQv0ALU3Q1LqZyHqFAXGQ3rOty+LP2JxHmWtBlCAXFP2rNsw9KO1IwGkVsBjBAXFP3rOsw9KS2MyImXuBkAAWGQ3rPtw9KT3N' +
        'zIlYwDnFAXFQ2rNtv8IR4IxFjYvElGAYFQ1qMtv7HM5AwDhZtFhDAYFQ2rNvx+KL7ByFkdxJlJAXEP2qMtw9LK4EuDfVtDlIAWDN0oJrt6IF0+p+ZPo8fBAXDNynIqt5GBz7o8XNl6a8AXDN' +
        'zoJqr5GCy7p9YQn9cAAWDN0nIop3FFu8o8WNm5cAAWENznIpq3EDv5o8WMl4Y8AWEOzoKqt4FDz6r+aPoAa/AWFP0pLrv6IF0Ar+cQqDfFAWFP1oLru7KDzCr9bQqChGAWGP3qMst9NJzLuA' +
        'bYtDmKAWGP3qNst8KIyLuBacvFkIAWFQ2qNsu6IFzDtCchwJhGAXGQ4sPvw9NL0MzJgl4OsQAWGQ5tQuv+OLyNzIgm4PvQAXEP3rOtu7MGyEvAfizNkMAXEP3qNst7LEyDuAhgyOiKAXDP2q' +
        'Mrs7LDxBt+hfyMeJAXDP1pLrs6KA0Ct9hexNaFAYDQ3qNsu8NI2GwBjezQfJAXEP2qMrt8OJxDuBjfyKgIAWDO2pLqr7MKuAs/iZxFhGAWDO0oKpq5KEr/p7dStAaEAWDO1pLqr6MEtAr+fW' +
        'vCcHAWDP3qNrs8PJsAtChYzEkLAWDO3qMrs8QKs/sAhXyEiJAWDO2pLqr7QJr+r/gYxGfIAWDO2pKqr7PKq9r+hZyIjLAXEP3qMss8RLsCuBjczLhLAXFQ4rOvw9UOvGxFmk0OfMAXFQ5sOv' +
        'x+VRwHyImn3PhOAXFQ6sPvw9VVvFyHlg3MlQAXGR6sPwy+XWyIzJng5PmSAYGR6sPyz/ZX5L1Kri5SmRAYGS6tQz1/aY8N2Kti5SlQAYGS7tQ02/bZ8O3Lul7RlSAYGR8uQy1+bb5N3Nuo/R' +
        'saAXEQ9tOvy6VY0K0Ltk5LtaAWBO4qJrs3NW0HwCvHp7gWAT+Nsl7jjtDZ4FjEkMp6YYAP7Bcy6YXc6Y68XNeitHfaAK0BDxM23+LY63RQWGoRqe',
        'zAvMFfLMTVSKcUHhTImUGrYFsdGecITXGhbKkgGcfHfgKriFkhIjiJkhHkgIghMZhFXfEggNiiLbeHegMnjEggNbdHheMgdOmfHngFbdJieMoiGfhNdfLhiNXgGZfGfgNkiIfiMcgJjiKiiK' +
        'hiNfhNdhJefMhhOiiLfgObfIbeIddLhdNjeJheKbdJTROIAV',
        'wBElEFZHFTKGNMHLOIKQIKSJLTKNULQVMSVOVWPXWPZXQbXRcXSeYSfYTgYUhYUiYVjYWlYWmYXnZXoaXqaXrbXrcXscXsdXsdXqeXmeXieXedXbdXYcXVbYTbXVbYYbYdcYhdYjdZjfZkfZ' +
        'kgajgahgafgacfacgacgZdgafgajgbmgcphcrhcricpibmhbkhbjhcjhdjhdjhdihejhekhekhelgelgdlgdkgdigdhgdghegheghfehfbhfZgfXggXfgWfgXfgYfhbggdgggggjhgkhgjhg' +
        'ihfghfegecgebfebffbffcfgegghghkghnhhnihmihkhhhhhgghffhdfgcfgbegdegeeggfghfgifhifhhfhgehgehiegkfgmfhnghnghngingilgihgiefibeiceheehgeiifilfingjphj' +
        'ohjmhjjhjhhjfhiegidgicgjdgifgihgihgihhifhhchhZgiXgiWgiWgiXgiZficfhefgffgffgggghggihgkhgkigkigihgfhfdhfdhecgfdgfegfghfjhgjhgihgihgihgihgjigiighhh' +
        'hhhhhgghgghgfhgehgdhgdhgdggdhgdggdgheghgghgghhghhghhhhihhihhihhihhhghgghfgheghdghcfgbfgbfgcfgcfgcfgcfgcegdegdegeegfeggeghegiefiefjeejedjecjeaieZ' +
        'heYgeWfeUddSbcPabNYaLWYKTWIQTHMQFGNFBJE',
      ),
      register(349.0,
        'AYpywt26//79////ARnu0vi09///////AVgtssb05///////AVespoZs5/8/////AVdrolVnz/65////ASeunjXrz/86////ASevniYw2//8////ASevnjYv5//8////AUdvmjXr3/+7////' +
        'ASdvnfTr4//8////ASd0mfUt+/+//9//ARd0meSq9/+9/4//AScxmeQn/9///6//ASczngRr+////4//AScymgQp99/8/+//ASbxmeQo/8/7/6//ARd1nfRp/8///9//ARcwmfQo+6/8/3//' +
        'ARcvmfQo+6/5/4//AQcvmfPn+5/7/7//AQcwmfPn+7///+//AQcvmeOn/7/8/7//AQbuleOm/8/9/6//APcvldOl/7/9/8//APcvldOk/5/6/3//AOdwldOk/4/6/9//AOdwldOk/3/5/7//' +
        'APdwldOl/5/8/4//APdvldOl86/8/3//APcslfOk78/8/2//AQcrkgPg/8/7/3//APbslePl/7/8/5//AOcwlePk+2///9//AOdwmgQm94/8/4//AOdwlfRo/9/7/3//AOdvleRl/6/6/5//' +
        'AOeykeRm/89+++//APdumeTl/////3//APculdSk////+5//AQculdSj////61//AQdwkcSk5///8+//AQdxldSj6///44//AQdvlcSk5///54//AQdvkcSk5///30//AQdtkcSk5///2z//' +
        'APdujbSm6///31//APdvjcSm6///24//APevjcSj5///16//APevkdSk6///18//APeukeSh8///y4//APevkeSh////y6//AOfvkfUi////57//ANfwkfVi////76//ANgvkfVi////53//' +
        'AOgvlgWk////67//AOftlgWk////36//AOgslgWj////44//AOgtlfXk////54//APguleXk////+///APg0meak////+///APf0oedj////8///APlqnthf8///8///APc+u2o27///////' +
        'AUf0xuyo8136xw/z',
        'AbrJvv6NMFev4+fLAcoElw5HNDCeJEZEAdg8i35+O7ReOARiAdf7h788XAUqK9RjAdg7i++8cQYtx06lAei+lCB/dUdvzw7qAfjBoGEGdWgw0x9aAgjDpHGJebky4z/hAfjDpHHHfbpz81A0' +
        'AfkErKIHifz335D9AfmGuMKLpn62q5H1AfmIvMLLvn74q6JxAelHtLLJxkz5q5IsAelHsLLKpjx4o1HpAelFsKKKqhw6lxLnAemGsKJKshy7mtRtAemGtKJLsj47kpUqAekDqIGIkcu4diQg' +
        'AdkCoGEFgZo3YfPdAdjCnFDEhZp2VbNYAejCoFDDiZqxRYJXAejBmDC/hYnrOYJYAdi/lCA7eVkoLWHQAdiAmCA+hWmrOXJWAdjBmCA+mXowRYMfAdjCnC/+rWn0TZLnAdjBnCA/mXn0UbOs' +
        'AdjAnCAAdXnyTbPpAdi+lA/+YWlsQZMiAdg8h+90SQVkLYNYAdg8g+9wPMQgJYaWAdh9jA+zpQVjPZLZAdj/mBA6tWnsVaJcAdjAmCDCkZqwUbLfAdj/mBCEhZuySZLeAekBnCBFDbv4UZNZ' +
        'AemDqFCGDf0AWeOkAek/nCAACak/RbJZAej+kA962Ua6PVELAek/mB+44Wf/TXIQAelCoC+44YkDXZLWAelCoC+44YfEYfOaAekAnB801WdFWeNWAej/m/6wyUZETcKNAej+l+4vwRWCRcJS' +
        'Aej/l+4uvTTCRbKVAelCnA6zzXVEWeOiAflCnA722XVFWbOeAflBnB933VXEWXPdAekAmA+77VU9YWNcAfkBmA//AVU8cXLaAflDnBAFHXVCeZNqAfmEoDCKQaZKZcSzAflDnDCLTaXMWgUm' +
        'AfkAlBAIXVSHQdQ2Afi8h9+EX7LAIYLIAeh7g78CX6I7EUCNAei7g77CXKH6ETFUAel9i98DVWH7IRMYAfqFoFAI+hIWbWSCAgvKrNIQHqRiljcFAfzJpQKWVymZAOxFAe7HqVEYInuWEzyI' +
        'Ad7Hwf/uAp5FEurH',
        '4APkFNWKINOENPERTFUUFTVFTWFYaEfeEhhEejEdjEdjEfkEikEciEciEeiEfhEdgEafEggEghEjiFihEhgEefEYeEVcGZdEhgEhgEgfEjgEmhGcgEceEefEhhEhhEghEhgEggEifEngGmhF' +
        'lgFjfElfEpfGqfGpfGmeFhcEhbEibEnaGwbG3ZF3UHwGKjAR',
        '7CZ1FZuIZpKZkMZgOZdPZZQZWRZSSZQTZOTZNUaMUaMUaNVaNVbOWbPWbQXbRXbSXbSYaTYaTYaUYaUZaTZaTZaTZaTZaSZbSabUacVbdWcdYcdZdeaeedeeffehgeigeihfhhfghgfigfih' +
        'eiheihdihdihcihcihcihdihdihdjhdjiejifjihjiijhjjhijhhjhfihdiiciiciichichjchjchjchjdhjeikfijgijgijfhjfhkehkdgkcgkbgkaglZglaglbgmdgmegmfgmggmggmghm' +
        'ghmghmhhmihmjhmjhmjhmihmihmihmihmhhmhhmggmfgmfgmegmdgmcfmaflYflWelWelVelVelVelWekYekZekbfjefjggjhgjihjihjhgjhgjggifgifghgfhgghhghighjghlghmghngh' +
        'mghkgghggegfcgfbffbffbffcfgcfgcfgdfgeggfggggghgghggihghhghhghhghhghhgghgghgghgggghgghgghgghgggggfggfggfgggggigfkgfmgfmgfnhfnhgnhgmhgmhglgglgglgg' +
        'lgglggkggkggjggjggkgfkgflgflffmffnffpgeqgeqfeqfeqfeqfeqfeqfepfeofdnfdmfdmfdledkeciechdchdchdchdchdchdchdchdcidcjdckdcldcndcpdbrdbtcbwcbycb0cb2bb' +
        '3ba3aa3aa3Za3Xa2Wa0UaySavQasNapJamFajBa',
      ),
    ],
  ]},
  // m2
  {lead:false, vowels:[
    [ // a
      register(125.0,
        'GQOJFJMRbooouxppkkiimqpqoqv1768/////////////HRQJEHPXXolkotsrmklooopppsu0vz9/////////////ISSLEHNUWkhhlspoifhgklmkosszy6//////////////JUTKDIKSWkhg' +
        'kpnmgdejhhgffmmrsz//////////////ITRKEHKTYkhhkpnmfddfggfebjhklu39////////////JVQKEJINYhfgkokldcbgjfgchnmrz078////////////LUQLEJHMZhggkokkcaYdebbY' +
        'cgiptvz0////////////KRTMDILTTfheimmkfcZcdedcbgjmpx355///////////',
        'AsOsCM3NW8g7V3b0XtEV1VsIgwKe4UpXumuYoW3OnLsH',
      ),
      register(253.6,
        'RHBVnhulaegdpvw56/////UJBXrgqlXVVXru03//////TKBSjcmjTORUmq01//////TKBQlaogUNQRknx3//////TKBPfdlfTOORhkt9//7///ULBSedkgUOORglq4/98///ULBSeblfTNNS' +
        'gkr5+/7///RJCKhbldUPSTkm16//////',
        'AhgDAl/fxBDIcz/dwVu2+B',
      ),
      register(331.8,
        'YATlpicSWpw8////YAVmqnZVUtx7////YATgmdWPRjt3////XAWemhUSTpx8////XBPfneVJNfm58///YASgojYTOmr99///WAQephVTSov2////XASfkfVTWr25////',
        'AWQzPm675LL7Jk04',
      ),
    ],
    [ // e
      register(122.0,
        'EKFKTXjkingaWUVWWWUVacdeghlsqruw29+/////////FLFJTWijgkeYURRSSUSTZcddhnrtvvvx27//////////FKFKUXjjfkeYTQQRSTSSXcebeosuutx279//////////FKGLTXjhdjcV' +
        'RPPQRRORWYYWcmqpsw06////////////FKGLSXkhdjbVRPPQRRORWYZYdmsqsw16////////////GLGMTWdfeeVPMNQRQQNPTWWYemnoqrx3799/////////GKGMUWdeeeVPMNQRQROPTWWY' +
        'emoprsw39///////////DJINUaijhjXSQRUWWUTWbeddjrsrrt07////////////',
        'AsCKqBNRn+j+Wo5Vr+VtBU4Iw6LkTbilkxzCw/Xrkq5c',
      ),
      register(255.6,
        'GCVhjWSRPMOZnz00//////KGXagSOMJHIQbqvwz86+++QNXVaONNHGGMXnsquxzyyySQWVZONOGFIMXpumsuzyyyRQVVYMLOGFIPaotnrvyyyyRRTVYLKNGFKQbprnqwz000QQTWXMLOGFKP' +
        'Zmomsxz222POUXYPMLFFKPanxpvy1777',
        'AajCS8CReq67OmIZq3Qajs',
      ),
      register(332.8,
        'DOVWOMNHPWfus035ILWXLJHGMWmqoz14JNYYNKHFJUlnmxz0KNZYPLHFHSlihuxyLLYXPLGFISlkfuxwKKYUPMGGJSklftzyKKYXQMHFISkohtz0JPbaOMLEHRcopmz1',
        'Ac8dpNif7FUDepTg',
      ),
    ],
    [ // i
      register(124.8,
        'DIHUdhxsmsmijeVNTXaabaVXcadeksx19///////////DKFXcgvtnskigbTNTVWXZcUUcdgiow75////////////DKFachrsoskghbPQTWUXbaVYgefhpy47////////////ELEXegtwntlh' +
        'hcTPVWYWZeXWchikpy34////////////FJEabjxxoulgebTQUUVUZcXWbjhkpw16+///////////EJEcbjptoskedYMVUVRWacVVefhmrxy+////////////EJEZcitwpulgfaRVXXVWagZX' +
        'dfgimrx38///////////CIHahlv1y3tnolecgkjhknikkkoquv768///////////',
        'Ao1L2JDo8mGl9d8Ij+cxJvIcvSnCUrLsQpH2D0oSJyh2',
      ),
      register(252.8,
        'APelphURQYTimvy//////5GMVumXUINHWGYcet798//4KRZunYUGKGUGZegt7117/2MUbtmXTGKGRGYdhs71z4/1MUbrlXSGIHQGXdhu40w581MUbpjXRHHIPGWcit1zt55yNTbqkYSHHIOF' +
        'Wcir2yu35yLQgjlXOFGJJPbijx3118+6',
        'ACeazMpr+Bmf1HctVv+Jmx',
      ),
      register(344.2,
        'BUbYVNSSNcls////EVbUNHHNMZkz97//FYdaRJFMJXpq5898JXkdTJHKEPfe04z7KWhaOMEOFReey4x3IWgZNMENGRed53y1IWgZOMEMGRee50z3FUbXMLFLISee0156',
        'APFm7ISpw9KhLq4L',
      ),
    ],
    [ // o
      register(124.6,
        'HKFGMNgjovozz200wrswwzrmrzv2////////////////GMELISemiumr101vnmostpiizsx1////////////////GMDQIYWnkn2uxywukiopsmfruwx2////////////////FMEKIWUlhuus' +
        'vuztjgpqqpggursv6///////////////FLEKJSVlhrtxwu2ukhmrnsecqopqq6//////////////FLEKITWkiquvwszukgnpopdcpnqqv///////////////FMENIVWhjwtsuzwvnioprkdk' +
        'vvwu9///////////////EKGHPUVikuwvvz1xupnutpknu201+///////////////',
        'AwIK+RrOqX3QtVCe9UtPqUp6U2St7bidkEGelNlEGlgP',
      ),
      register(252.8,
        'DEMXiy1qjSegs2////////FDITbtvtlQbgqx/+//////FDJTbvtvlQYaqx/+//////GCITcvutlRZfrx////////FDITcvstmSXdqx////////GDHVdyurlPWZqz8///////GCJWf1xojRYY' +
        's2++//////FCKbjz1rkUafv8////////',
        'ANnuGlFWjw2ARPeEBwe8Jg',
      ),
      register(345.0,
        'BIUisxlUZi4/////DEReoodUXo9/////DEXejkYWXo+/////DEWdihVUSo9/////DEUgjkVSXq27////DEUfjhXRUq58////DERfllZUTt56////BKPnrnZcXq//////',
        'AOdznwSMKlm3jL3H',
      ),
    ],
    [ // u
      register(125.0,
        'DHGaPYdkjqvtx90wv5872wtw057/////////////////EHFOOMdbZqiqox2qur/553y6w3887+//////////////EIFQMMZfboipqt1tqt8y3yu622/8////////////////EJFRLMYkfpkp' +
        'ut3vpt4yztq20z85+///////////////EKFTLNWieokouv3upv20yrs300+8////////////////EKETNOVgelipvw0tnyz0xqpxy476////////////////EJESNTWglmmrw1zvr6567134' +
        '1/5/9///////////////DKETNUgyqywy388406889yuz2249+/////////////9/',
        'AtEK9+86twqjbSNWwE+JrIW2RhOctH2P3zmvSVEoS67X',
      ),
      register(256.0,
        'BKSVahwsgZfq1////////9BHPbjiysfUXh4/////////CGPbkk1paZWh/+////////BHOYiiykVZXg56////////CGOankxkWbal/7////////CGNdnkwlWZZo9+////////CGLfnl0nXaXi' +
        '3+////////BHPdloznZfcp8/////////',
        'AIbU+aBFObokHVCXhKS2Jg',
      ),
      register(343.0,
        'BHervmjabr//////CEfxtrhZcv//////DDfussiZcx//////DDftsteaex//////DDg2wtgXb2//////CEg11vdWcw//////CFgu3tfYeu//////BHguyqjhey//////',
        'AEcwd4JXeeSsFgJh',
      ),
    ],
  ]},
  // m10
  {lead:false, vowels:[
    [ // a
      register(127.8,
        'JQRJEQKITkokmntrgeefhmsplw///////////764+/+/MKTKDTLIamnloqsqhfhnmrvsz////////8793004998/NJUIEUNIajolqpqmecfklls3z///////6553zwy09549NLTIDVNIUjjj' +
        'lmlkbXadjpv08+/////////73yvx1434POVIDXLJVggejjneZVUUadpy86//////////83y33686OOVGGUJHWigehlmeXSTSXalz2+//////////64324359QOVGHQJHXifegikgXQSScbp2' +
        '47//////////984887//RQVFGSLGYhihkloibSTQaao784/////////81xy13467',
        'AzbCT1Vt64c/iIsb0NqIvFoGnBcpuClWrIlDpDj8iKk8',
      ),
      register(258.6,
        'OGMCofmkYXat1////+6389QGNCqekcTWawy/6610vyy2SFMDkegYNRVx47+213ttu1TFNDidfVLLav95/972yyw5UHMEfegWIKdu044+6wswy6WHIFdbfXHLRjx/811tqtw2UHHFaWcTJKbf' +
        '070zyoquv6TFHHXUcUIKQiu83yupnrqz',
        'Ap0G3KkMbjfLTjJOyRi3Gn',
      ),
      register(352.6,
        'VIBbaVLStn//9zzyZIBbcSMUul//7xwzWIBbfUNWwp//5ux2QKBaZSObzr19zxu1TGCXZQNPzv491utxSFEUVOMK+rv6wqqwSGDVXPMN20x6wrquREFUUNLJ0q271psw',
        'AV5c0azvR97yWrCX',
      ),
    ],
    [ // e
      register(129.0,
        'BIMVejhiptkcYejjeehmstsux1898////7202zz33333CHKUdhikqtjdahnkeegmstrsz9///////5246x255555CHKUdhikqtjdahnkeegmstrsz9///////5246x255555CHKWeffgmngZ' +
        'Udkgabfnsonw2///////8zx2w07+++++CHKWeffgmngZUdkgabfnsonw2///////8zx2w07+++++DGITadcelbTRVbaWUWbfjgqx3//////921y1849/////DGITadcelbTRVbaWUWbfjgqx' +
        '3//////921y1849/////DGJRZccdhpWQNUbZRRXWWaeoy67//////xuwyz044444',
        'Ak+KnGj8UIWduWvBVn/b18RfGZQlU/HOfz1Pj7g/vZ6J',
      ),
      register(263.2,
        'JBSTUUVYWVanz+//892444KBTUUSRSPRYtmz/00/vzzzJCYWRPOPNQXnr653xxtvvvLDWYNNONIRWot4xvxnwwwwLDXXKLONJRVkw89wzqxzzzLCWZMOSSKSUhv8/08w4444JEQTNMPTKKNa' +
        'jw/83w4666KFQXVOOQHIMZfr/34s9666',
        'Ap8fYSyNt/7ZDhu2V8Dl8X',
      ),
      register(353.4,
        'QQSCHRSOZn3+2144PMQCHPPTgp16ty11QMRDHLLTgkw/qy22MKODHONSgbq4m2yyONRCHNNUhnx/s255PMQCHOPSft3/w866PNQCHOPThv5/z999LNPDHPPThq3+u677',
        'AKwQcwQKmQqRkyLw',
      ),
    ],
    [ // i
      register(131.8,
        'ICSaeonntscRdecaVSPQSYft1///////8836873+////OBTbfpllwqYNaheYRNQPRdt55/////5/+804//98////OBUcfommuqXMdjfZSOPOQdv35/////7/+7w5/+7/////PBVdfrnmuqZM' +
        'didXQOPORez+5///////71z5//9+////QBXefrnmupYLgjeZSQQQRey/7///////8107//9/////QBXdgsnmvrZNdkfZSPPQRey/5/////+//4z6//8/////QBXegronvrZNfmgaSQQQRew/' +
        '7////////618////////QBZggsnnwsZOenhdTSRSUh2/////////+74+////////',
        'AtEpZ+pTyxZw+oS3dvOn9UujJpROhvS0Y+UwWBmCgX5A',
      ),
      register(263.2,
        'BZqhsSaVJMe3///760////BZokpOdXKLb1////8189//BdqmoNkYNPc9////24////BblftMhVPRY5684910/75/BakepKgQLMVv82z7ut434/DZidoKiTHJUw9x/3vs2y1/EXgdpGiSIIUw' +
        '7w/9xrz0z/DSbaiEdPQKYrrq/+xlwzu7',
        'AgcNwkMyKtAu05VwZ0mIw6',
      ),
      register(355.2,
        'BVbLeKQP0y/6516/DUYJYGOQsy/63y2/GUXMRDMNoy//zwy/HTWMQCPMnw/75z1/GSVLQDONnu/60yy/HSWOOCNMmt/6yxx/HRTOPDKMmx/2uxx/HTTUPCKRmz90uy4/',
        'AUGHBYwqhluMl3Ny',
      ),
    ],
    [ // o
      register(127.8,
        'HLHHMIMdpwnmoljhbYWYbhqx7//+////////97386776JKGHKJLcpulnokifcaVXXfp0+/+8////////9449598/JLHHJMHesupnnnjgccaabgox+////////////+79+/98JKGHKKMdtvmm' +
        'nlheabYZYer1///9/////////7586++/LIFIJJQdssknmjfbcaZZajv49/+9////////795559//KKGHKKJerwllolheZcWWUapx+/7/777////+94043165KMHHKKJeowklokfdaTQQPapx' +
        '4w61887//875wywz0z32KLGHLKLdoxlmnlggbQRORdv01p/v8//++964twyz229+',
        'A2l0eEKBgWEiR0a5a7a7UsIi7qrx7e6PkHdQAZDtHuwd',
      ),
      register(264.0,
        'XAOVyppwYhmpx///+7526/WAOZomnqVasum//43v0017YAOZsjljUToso//41ruw06ZBOVpimlNMeqk//2zputz6ZBNXlhkfMSgmg//66pst03YBMYjhncOSeng//44qttw2YBMakgmbOOhn' +
        'l8//3qqsy0YBOanjjbPMaqo//72por21',
        'Agxz1PxUctxSy6H1AUlANp',
      ),
      register(351.0,
        'LDFdaPRNx9v4uuqkMDFccPTNs925uwvkMEEdaQSPo9x/1rwmJEFaaKORqw7+xtrrMEEcbMPPp2//zstsNEFcaINOss//vqpsNFDZcJQSw0+9squtLFEUWKKNs126uqrt',
        'APdc7cmtwSkjFS1B',
      ),
    ],
    [ // u
      register(130.6,
        'JCOVTLapwuqqqrsedeZWX2/////////////4+///+99/KCJVXQUkrvponpofbaWPLhw+//+8/4///++1t2yx08/6KCJSVOUlrpqlkmkeVdWRPhz88/96448////1yz0v25/8KCISVPPiqvqo' +
        'mrrgXeWPSfy//////6+////4x22z4///JDISUQOiquonkopfTcWOPet89/9973/////ytxwz2//7MCKUTPUmsvnpkkueTZRKSk//6244p/////7q00zz5//3MCJUTPUmpwmokkpcQaVMRf5/' +
        '5367p2+///5pyy0uz/81NCJWTOWqp2mmkkodXZTKSi//8269p3///+3t00wu4/70',
        'A7S1pNTEtwV4fJsc1cBao9YjV1zGkuF0jO4gzb+dBglJ',
      ),
      register(263.2,
        'BULmsonccPl//+///z9777BTOlvojdYJk/15///qzy/1BTNlwmjbZKg8061//rxs/zBPHjvjiYXNqoxi/91pss4yBPId0giWXMplvi/90ntn3wCOGakdkVYRtluu//4vww71BMHZkaiYZZlb' +
        'oj//8rss72CKJWkbbXWMlitht/6puq94',
        'AaKZq7V8MbDwYq0DpAd6XF',
      ),
      register(354.8,
        'AOVmhZQbu0i/6nvuBJRicQObgrs/1knyBJShbONeknw/4moyBLVedQLtojs/xwy0BKNefNKgqrm/3t1wCJObgMIiqlo/2vpwCKSYfOHjqmm/4uptARZccXNrrez/x3zs',
        'AWuyU6JAADTDf2Rx',
      ),
    ],
  ]},
  // m1
  {lead:true, vowels:[
    [ // a
      register(128.2,
        'AWefqwifot5+8+6/501w088786rpuu8068/////31654BNPOYYebky/7684/7451936/1pomv14/38/////7+/91COMIQSUPcorv4x157255x///1srsw765+//////////8BPNKSaWRdosw' +
        '/2167086/25/560uvv3/7////////9/9BQNLUbVSflp08x224wzwq1x02zw1ru1//+///////9//BPNMUZUTejn09tyy3tttjrruxxusnv09+8//////////BPOMUXVTehn37twv0tsqkstx' +
        '3sqvrv//7///////////BPOMVWWUdip09v0u0vuskvy13tqqps/547//////////BPNLTXVSeip07xxt3vrrjrswurqrpt+//////////9//CQMJPRSLerqquuvzusoljqm1qnouu//54///' +
        '//5///3zCPLIOWQLakooxrrt1nlocjmsmifsor1628///////7/3COLKNURNYhloypppxlmsZfgleglmkt441////////7/8DQLIMOPJXlmnsonuqkjhbjgpfgokp/517/////+/6/5xDPKI' +
        'MQOKVglnvnnqtighVeejeedo1t3/y/////////75COKLNRROVciq8nnmvmkhZefhddegmy327x///////7//DPKKLPNKWilqrmnspiheWgfmdbfou1/44+/////////2FPLIKMMIWjkqqlny' +
        'ojlgYedhaZhkq681z////////+/1EPKJMPNJVfkqsnoqrigdTbbfZYcdm22y/3////+////+DPKKLPNJWflrqmoqpjgcTbcgZZbepw3zr9///////9/9DPKKMQOJWfmqsmprqihcScehZaae' +
        'pw33//////7/567/FPLIKLMIXijuqmpynkqfYgffcdejqzyt0//////////4FPLIJLMIYiktpmpynkofXeeebceiozvuu////8/4//+1DNKLMQOKZblsunnmrjkpXbagadcgjo0s3/////+/' +
        '5440DOKMMQOKXcltsonoqijiWaadXacfkq1s1+//////7769DOKLLPOKYblrspoprkjiWabdXabcjquqw0//////5961DNKNKPPLXbjrsnopsjkrVebeYbecmttux1//////743yDOKLLONJ' +
        'XelrronopghdTcdeYadbjvrqv0/////+8334EOKKKMMIWhkpqonunijfXfedbddcnxvuo3/////64360EOKMKNLKYgmqpnnpoghZTdedbcdelrxvt/////959960EOKLKMLJXikpqmounhmf' +
        'Xddcbcecisup05/////59/42DNKMKNLKXhlpropsqkmcWdgfedefjrttw8////////44EOKMKMLJXijorootojogYddbbbjcgvsrt1////87/6z1DNKPKMNLXdjpunmnqjjkTZYcZcjehwqr' +
        '1y/////7///3FOLNJJMIThhorlmtmkxbbcbcdfhho4rwz/////65//22ENLNJLMJUgjmrnmooildVaadbaccj3ous2////95/47/ENLOJLMJThlpplmpmimeZZadbbdchwqwy4////+4/649' +
        'EOLMJLMIUjmprllrminoaaaecdbcits94+////+6/845ENLOKMNJUhmoqmmppknhXaegdddeksyzx8/////78z64EOLMJKNITjkpqmovnozhbeddfjlpx/1ww/////275536FNMMIKNHThjq' +
        'omnrnnueaecbfhimqtsx4/////6+472+FNMMILOHTjlnolmsolqmZcccbcddjxsyw+/////9+659DNLPJMPJUgkrpnopqophacdefeklrzxy/9///////51/FOMMJJMHUikspmnsnosdZccb' +
        'efgimusvy///+/+//748FOMMKJMIUhkrpmmrnnsdYcbbdehjo1z29/////+73549ENLNKKNJThlpqmpqnosgbbefgekotyzx2/////////69EOLNLJMITimrrnovnm+ibcbedfkjn5xx7///' +
        '////7725FOLMKJNISjmpplownmymebcdbeiglxrv0/////86635/GOMMJHNISgjspnpsmppcaabcecdenwsxz+////3/74//FOMNKINHTilqomnumnqhbdccdcdemst217///+185/8/HONM' +
        'JGMHUfjqoooonqmZaabccdeiqsw96///////8878GOMNJHNITikponmtnoteabbccfhfnvv20///////6567HPMMJGMHUejponomlpiWcbaddffkqvt45/////8/76+5GOMMIHMHUhmqrpqs' +
        'oqqdcfeeijlqz0/64/////+9778/HPMMJHMHVejnnopnlpiXbbZbcggp/xx1z////86+6575HPMMJHNHVejooopomojYacaceikntsy22////////886FOLNJIOITkmproqwml2feefjhixl' +
        'r4092/////6/7//9FOMNJIOHUjlpponvlkvebbbdcgmiszz4y/////7/+677FOMNJIOITknqqpounkxfbcdfdfqhlwsyt7/////8+29/FOMNKIOHTjmppmnulltdccbcdfogn0x8x///////' +
        '//78GPMMKHNHTgloomnplnkZbdcehjmnt1y31////8460120HPNMKGMHVelnnmoojoiWgddehmirvw2u6///////77+3HONMLGMHXeknnoqrlpnZgfihitnt/1+8/////////+//GMLLMGNH' +
        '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' +
        'm/uHU1OmBa5MoOnEa4mV/atIqHkJAwPoGe0KfFoJsIjKoBvIW3PnCb7PoOlJc8pQ+b1RwMrQAwPoGe0KeFoJrHjLoAwJW3QpDb8NnRpRg+rOAfyFqJnOAvNoGczKb/jCk/eAf2sAOsIi5MzE' +
        'VMYOacZaV7h/g4YnAvNoGczKb8hAi+d7f2g8NqEe3LsEUDVCReLycCl9e3VsAvNoHczLc8hAi+e6g4d7NqEe4LrFWEXJUdQ6lBj7c9WrAuNoGcyKc+iAh+dAf3j7MpDc2LrCYFXxSfTHp+X4' +
        'Y4VxAvOnFcyIcBkBjAdFh5m9NsEd2NtAaCY2PmdOv+V6Z3V1AvOnEbxGcBkBiAdEi7k7OsEe2RsBe+c9PuhR3RXCd8X3AuOlCYwCb/g+e8b/f6h1OnAczQqAfAd8OukP4ceBq9c8AtNi/Su7' +
        'V6VxWzS3TyWtGj9XvTk8hFd5TxHKdlzg8V2IArLf9JsxJ1NoMnHo8q+Ko8RjCZq+kJRHLSAecE6f7XxL',
        '1AhrAXlCPbDNQFLKFIIFIIHJMIJqOMaONXRMnXGbVSMTJmaRpcIbZOcbLdaKrgOpgNUaMWcKRcNVcTbeMefOaeKfgIcdMggLTcMnkRZgRdiOeiMahNnlLqnMflOYiRonLnmKWhMikMgkLmnQ' +
        'mmLrrNnnM1pOsmOwpJvoGhiKhlLhjMnkRwoV3qU3pU3je3fr',
        'zAHyBIwDKuFLrHMpIMnKMmLMkLMjMMhMMeNMbNLYNLVNKSNJQOJOOJMOJLOJKOIJOHIOHIOIHPIHPIHPIHPIHPIIPIJQIKQJMQKSRMaSOjTSqTUsVWpVXiVXaUXSVVPVVQVUXXXdXZiYZlZa' +
        'naaoabnabjacbZcTYcPYbNYZMYZOYYUabcaclcdpdeqeepefodfndfkdffcgbbgXbgWbgZbfccgddhddhcdhddhhehofgsggrgfqggrghrghpggifgadgUdfUdgWdfXegWegVegWegWefVeg' +
        'RdeNdfMdfPeeVefcffefgdfhbfhdghhghighefgZfgXegYegafgcfffggfggfggeggdfgcffcffcffcffegggggghgbggVfgTfhUegZggghhmihpjhmjhhihZggTghTfgYhhdhggighjggig' +
        'eigbgfbhfagfaheaheeiejjfnjfqlgslhrlhqlhnlhmlhjkhfkhbigXifVheYiegjfokgqlhokhmkgljfnkgnkhkkhgjgbifWhfVgeZhfeifhjgijhijhhjhgjgjkhnkiplimkihkhgjhijh' +
        'mlholiqmirnjrnjpmjnmimlinmirmiumixmj0mj3nk2mjxmjslinlipkitljvmjwmjvmivmiulirkimkhiighjghjggjggjggifgjggjghjhhjhijhjjhkjhnkhpkhsliuliwlizmj1mj4mj' +
        '7mj9mj/mj/mj/mi/li/ki/ki/jh/jh/ig/hg/gg',
      ),
      register(254.8,
        'IJFEUiklrtakgcfop68w/xGMFEayoqlofhpkexz14r68FNGEdnwwioqixl4r765y1wGMFFfjuymvkkdbiq414sxxGMEFlmu0poefYXes/41w/8HLEFymu23lceZZkw6/8633HKEFuot1vnce' +
        'Zbnz//0967HKEFtmsw0igdWakt+90/4/HKDGrns4tiieXdlw+7v/3/JKDGkrt7poweZokt252z09IKCIUoqlpndoacip1zvtqrIKCLSklmghhXSlav143owpMKBMblmokYiZYoh83z/uv/NL' +
        'BOYnkniYcXbjmv73u9r/LJCOWjgndbVWQdeo5+ypwzNKBLbihrebXUTgmw92vvs7NJCKahgpddVVQfju54utwyNKCKajgndbUVQfhy05sz44LKCNTiekceTQQce/304xvrLLBMVkfjccTQQg' +
        'j565uxx0PKCIdmhtdhTTSco736s2v/NKCHWjhldZRRPblt/7xruxNLCGYhjkdcSRTbkv15utxyNKCJTfkkdcSPRgdyz2wv1sOMDFaghlbZRRSfh8z7qvvzSMDEejiqdcUTbcp770s3q/OLDF' +
        'VehibaPPRagw74xrutPICKSdhiefPSShks23ytvpONEEbehlaVPPdZk8y2qws+UODDfgikgSSSmju+7zy5x/OJCIQagjbcONUheuxytu/rPICJUeijggRQWhgwz0wryrTNEDhghocXRRnes5' +
        '4wszp/RLFDceiqbcQRjbm707uvs0PICJScihhjRRZdgq1xvqvrOKDFTchjacTMdVmwv0onnoTMFDegitcaRTgWt9ywoto7PKDGSeijaZPOVWlvwzplnmPLEEXghkbUPQXTkyvwnnpuRLFDae' +
        'jnbVQTXTmytwnolyOKDFTdiibZTOSVj0rtmlmoOJDGScjibbSOSXfvptjmorOKEFUdjjabVPSUn0szmllnPLEEWekkcWSORTlxtwnoquPLEEYelkcVSPRTlwtxlnotPLEEYelldWRORVmzww' +
        'nnpsPLEEZfllcWPPQXn2vwoortQMEEdgmpeYRRRcr4v3qtt2TLDEjlmmkYXUciv01vx8y4SLDEeilpgbXTUfw22wx1u8PLDFYfjlcVQPNTntx1uwwsPKDGaehpaZSSPXs4y2vwtwNKDIRcig' +
        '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' +
        '7wg9xg/xg/xg/xg/xg/wg/wg/vg/tg/sg/rg/qg',
      ),
      register(339.0,
        'RFCWghdYQTdpz3t1RIBZgpgSSadqzoxqSJBggvkUVbdu/pzsUJBfg0mXVbhs/u4uWKBehulaWekw/x5vYLAegskZWehx9w4sYLAcgskZWcf0+w4tWKBdfunbWdj5/w4tWJBbfwmaXdi1/v3t' +
        'WNAehpnZWhh//15sOGCSdnePPQXn/ownOGCUbkcRQTVm9ozoRGCWaicRUWXl9o5rPGCWahbQUXWj/mvsOFDSafYNORXj7lrmNGDQaeYNOOVj3omqNFDQaeYOOOUj2olsNFDSaeYOOQSk4okq' +
        'OFDTaeYOPRSl5ojrOFDQaeXOOPRj1nipNFDRZeXPOQRj4nhoMGDOYdWOONRh2khoOFDRagYQRTTm/mkqNFENYdWPOLRg2jipMGDOYeWOOMQi5jlnNFDOYfWPPNRh/knoMGELXfWOOLSg6jjp' +
        'OFDPZgXOQQRh/klqPFDPZhXOQQRi/korPFDPYgXOQPRf/jlpRFDPZhYOQRQh/knqOFDNYgWOOOQe/jlmOFDNXfWOOORd/hilRFDOYfXPRSRe4kjmRFCPZiaQRTQgtkloPGDNYeXPNOPazigl' +
        'PGDPZfZQPPOcuijnRFDPZgZROPObwjlnQFDPZhZRPQNd0ijmPFEOYfXOMPNb6kjmRGCPZhaOQSPeymjpQGDOXeXNOQPb+jilRHCPYfZNSRQc3jkmPHCPYeXOORPa+kilOICPYeYOMQOZ9khl' +
        'RHCRZfYOQUPc7linPICRYfXOMSOa/lhoUIBSalcQPVQf2oorVIBSZjbPPUQc8nosUHCSYhaOPUQY/koqRICTYgYOOTRY8llpWJBSaldRNVSb+oouRICSYgXNLRRW9mkoSICSZiaOOUQa4qpt' +
        'WJBRalfROTRbzqrsVIBQakfRPSSX0oqqTHCQZgaPQSSU2mnpTHCPYgaOQRTV1mooVHCQZjePPRUY4oqrZIBSckePPTZf/qurZLBYfg5PPbdj7p6vUOAcglsTVlnp/v/yJFDRfzjXagpu/y87' +
        'FLCXkhSYXjemmmsv',
        'AtzChHkFTo9H87zuApw8dAY2HJpwc5GpAry/fAZ5LVq5d/LwAs1EiOf9RbwBmGX8AqzBfPd7OYv/tJa/Amu5WFOp59SYWdqNAjs1SAIjx2LQUXkFAjt1SBIhv2JMVRlBAjt0T9Hdt2IOYTqH' +
        'Aip0O33PbcyKuTDXAqz/vJqGUY0H2UcKAt7CvPrFSW0J5RZAAv/H0UzPdl+VLoAZAv+H0TzQel+RDk7VAu9EyRyQfj/P8h2UAt6CwOwMcf+K5ewPAt6CvNvLae8H5cvNAt7DvNvLZe6G6cvN' +
        'At7EwOwLbf7G9fzQAu8FyRzNejBLEm4XAt7DwQwKbf8H7fwPAt7ExQxLci9K6hxSAu+HzT0NfnAO8m2XAv+I2V4RktHXLuAjAu8GzR0MflBP6j0YAu9G0S1PhoDR9n4dAu+I2V3SkrHVAt9j' +
        'AwBK4X5WnvKa4yDnAwDM6Z8ZqzNf44KtAwDN6Z8ZqzNf84LsAxDN7a8Ys0Oh65MtAxCM6a8Yq0Pg63KsAxCM6a8Zq1Rh03KsAxEO8c9bv8Ult7PyAxDO7b8at8Rho4NvAxBN7b9br7Shs5Ou' +
        'AwBN7b8cr7Sgt4MtAwBN8c9fu9Vkz7OwAxBO8c9gu9Wl28PxAxCO8c+gv9Wl48QxAxCO7b8eu7Tiz5OvAxCO6a7cr5Rfx3MqAxBP6Z6bq5Pev2KpAwAN4Y5Zl1MbrzFlAw/M3Y4YkzNasxEi' +
        'AwAO4Z6bn1Qcx1InAv/N3X4YmyNYpxFkAu/O1U2WmyIUosBhAt+MzRySjuEPrl5aAt/MzSzSitHSxn6aAu/N1U2WkwKV+t+gAt/M0S2VjvGTtr8fAvAO2U4ZmxQaFxClAwAP3W4bq3RcA0En' +
        'Av+N0T0Xn1IXzs6gAv+M1TzXn2IZ1t7gAwAO3W1Zq4Qd/zClAxAO4X2ar5SdC0EmAw+M2V1Wo3Pb+xEnAr2GvWwPdk+71Qc/AkkuLquRei03x9aSAhgnInYHVdunpsJ6AjekIjf+MCtaheE2' +
        'AkdjLtd5M8xYdYAl',
        'ITvcfbplMwsO0vK2wH0wJztK1sJ4yMXYQecMfhIhgHZZQWZRXZTYbUdeNYcUabRWZShgHWZUZZUcbPYZWgfIggIhfHijGedMfcMiiGkkGdeNiiHhiHhiGeeMjlFgfIhkIdgNdfPhkHgiMorK' +
        'prKkmIklInuLfjKmoLouJmuHkoFmoIuuT40Q45P40W4RX4Af',
        'DacKcbSdbXebcfaghajiamjapkarlatmZumZwnZxoZyoZzpZ0pZ1qZ1qZ2qZ2qZ1qZ1qZ1qZ0qZ0qZ0qZzpZzpZzpZzpZ0pZ1pZ4qZ7rZ7ra4qaxoankadfbXcdWbeXbebcdeechgbjhaiha' +
        'ggbefbdecfechgbhgbffccedaceZbfYbfXbgWbgXcgYcgYcgXcgXbgZcgZcgYcgYchZdgbdgdefdefdefbefYdgWchWbhYchacgbcgZcgXbhWbhXbhacgedfhfehgeffebegXchUbjVbjXbj' +
        'ZbiabibbibcicchcchaciYcjYbjacjddifehgeggfggfggfggfgffhfehffhhfgiggjhfjifihfgggffheeieeideiddiddifehifgjgfjhfihfhgfhgfjhfkifjifhhgeghdfidfiefiggi' +
        'ihhkigjjgiighihghihhihhihhihhiggifgjefjffjhgijhhjhhihhhhhggiggihghihhjhhhhhfgiefidfjefjdfjcfjcfjdgjghhiigijghjgfihehiehjgiijkhmlgomfpnfpnfongong' +
        'pogqpfppfnofkmghkggjhijhklgnngpofppfnogjmggkhfiifiifijhiikkhnmhongpogppfoofnofnofmofmnflnflnflnfkngkmgkmflnfmngnnfpofrpfuqfwrfzsf2tf4ue6ue8ve+ve' +
        '/vd/ud/td/sd/rc/pc/nb/kb/ha/da/YZ/SY/KX',
      ),
    ],
    [ // e
      register(128.4,
        'ASdhkrxy52smjgfgnwokomxrommpt067+//6vqy33333BKQUajvurvoideipvvpnmkklifiny439///////99999BKNPWeklnpjcWPSaafhZaihgcaeipz03/////5344444BKOQWemllnle' +
        'WNPXgeffbfiiaZhpqx828/////200000BLPRWernlmnfXNPUhjffmiknifipx6+///////877777BLPRWdspklleWOPVekdcgjnpjgjow144//////1zzzzzBLORWdkkmnldVMQbceddcijj' +
        'efoppv611897//wzzzzzBKNQWdkkmnjdXNQZeegebgihcbinr0/8////9/1wwwwwBLORVcmllmmhaPPUhfdelggkeciuwy447/////300000CJMPVdiimlfbYPPTbdbaZfhgaZels177///9' +
        '//1xxxxxCJKNWhffjkbWSOPSYcYUZddcaafks129///+8/5zzzzzDJKNVgffhkbWSNNQZbYUXcdcZYcjv6178///9+/00000DJJNVieehiaUQLMRYbWUYcccaagnx68+///9//zzzzzzEJJM' +
        'VhefiibVQKMRXaWTWdddaZgqy385//////z11111DJJMUeegikeZWQNNZaaUYZabaZdny14/8//+/9/yyyyyDJJMVgfggjcWSMMPYYYVXbabZYfou2/+//////966666EJJMUeefhicWSMMP' +
        'YYYVWaZaXXdmt297//////400000EJJMVdeggicXTNMPXYYUXaabXWcks7////////666666DJJLUeeegicXUOMPZaZWZabeaYdmz487+//////44444DIJMUedeehbWTOOSaaYVXcddbafm' +
        'v4//////////////EIJMVeddeeZURLNUabWUXcdedcgow3////++7/244444EIJNUdeeedaVPINZYcVWbbgfbertw8+///7//4466666FIJMUdeedeaVPINZYcUVaadebenqy///////82vx' +
        'xxxxEIIMUdddeeaVPJNVXaVUZZdeZblrw+////7/+5txxxxxEIIMVddddebWRKMSZbZYaacdYZkqs2////+9/4yyyyyyEJJMVeeeeeaVQJMVWbWVaadeZaksw6////8//7w11111EIIMVdde' +
        'eeaVRKNUYbWVaadeZblps5///97/672zzzzzEIJMUceedeaVQINYWdVXaacaZcjpz7///////4ryyyyyEIIMVedddeaUPJNUXcYUbZbbXYiqv6////99/9133333EIIMUceddeaUPJNUYdVW' +
        'VZbZZbfpy3/+///975uzzzzzEJIMVdddceaVQJNWYdWTbYbcWXiow//////+/+022222EIJNVcdeddZUPJOYXfVWYYcZXclow5////8/90swwwwwEIIMUcdeddZUPJOaYeUXZYdaXckqy8//' +
        '/6487zswwwwwEIIMVdddddaVQKOYZdZUbZacZairv6///748/8x00000EIJNUbeedcYTPJOYXeVXZZebZemqy+++/96/83x11111EIIMVcddceaVQKOZZeZXaZdbYbknw8///////43uuuuu' +
        'EIJMUcddccYUPKOZYfXXXZcaZekpw2/////96/vxxxxxEJJMUcddceaVRKOYZdYUbZcbXZjqw6////78/6uxxxxxEIIMUcddccZUQKOZYeWXXZdbZdjov2///99/73uwwwwwEIJMTbdeddYU' +
        'QKOXXeWaXacYZhlt06///+75+/z00000EIIMUcdccdZUQKPaZeXWXYdaZcinu2/9/79/7/011111EIIMTadedeZUQKOZYdXWXabYYciqw18//////+vzzzzzEIJMUbcdddZUQJOaZeWWWYcZ' +
        'Ydlqz//9//9/84x00000EIIMUbcdcdZUQKOZYdWUXZbaadjrt0/////+91tyyyyyEIJMUbccccZUPKOYaeXVXZdbZbimv7///8+/67xyyyyyEIIMTZceccZVRLPaZcWYYZbYagkqy5//////' +
        '/6033333EIIMUbccbdZVQKPbZfYVXadaafkpv1/////+58syyyyyEIJMUbcdccaWRJOaZeWTXZdaYbhow2+/////+5vvvvvvEIJMTadecdaVQKPaYeWWXZdZZekpu2///9599/999999EIIM' +
        'TadeccZVQKOaYdXWYabZbeiuz3///9+888x11111EIILSacedcZVRLPYYdYXZZcaaejpy6/9//96+0022222EIIMUbcdccZVRKPbZeWUaZccdfkry4/+/99/43000000EIIMUbcdbcZVQKPZ' +
        'YeWVZacbcfluw3/////983t00000EIIMUacdccZVQKPbXdWVYZbacfktw3////9/66z22222EHIMSYdebbXSOMQXXbVWXXaZZdmv4///6+/86tw22222EHIMTacebbYUPKPZXdXVZXZZadkt' +
        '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' +
        'eZggahhahgZheZiaZiVZhQZgKYeHZdJaePafVbgZbhabhZchWciTcgSchRchScgScgScgRcfPceNccOccQccTdcVedZedcfeefeefefffifhmfhnginfilgiigigfieghffhgfhffiefibfh' +
        'XfgVffYffdfggfhifihfiffhefggfgjghmgjlgijgjfgidgjegjhhjjhjhgidghbgiaghahichifhiihijhijgijgijghkghlghkghhgheghchhehhihhniiphimhhghhbhfYhgZhgcigfhg' +
        'hhgghgehgbhgchhfhhhhgihhhggihgkhhoghqggpggkgfggfggglhgqghrggpggngfnggnggohgoghnggmgglhhkhhihhhhhhhgjhgohfshfshgohgihgfhfghgjhgkigjihghgfigghgkhf' +
        'nhgqhgrhgrhgqhgrggsgftferfdofdlfdkfemgemgfmgemhfngeogepgephephfqhfuhfyhg2hg4hg0hgvhhphgnhgmgglhfjhfjhfjhekhelgengerhduhdxhd0gd3gd6gd7gd9gd+gd/gd' +
        '/gd/gd/fd/fd/fd/fc/fc/fc/fc/fd/fd/fd/fd',
      ),
      register(257.2,
        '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' +
        '3pi2pi3pi3pi4pi5pi7pi9pi/pi/pi/pi/ph/ph',
      ),
      register(339.0,
        'HCUSMNZZZahv/153JBXTOPZXXWbsvtttHBZTUYefnkx//4tuGCUMOSWZgjw45/zzIBYPORYYZXmxsqjjIBYVQQcYcXl/tviiIBZaOOebbak4tw0zJCYWLLcYbXetxx32LCURKLbYXYXmytts' +
        'KCYWKKYXbXfu0s10LCZXKJYXbWdrxzttKBaZLLYWYZj4vwuuKBaaNMXWYYj1zuwwKBZZMMXUYXiwzuxwKBZaNNWUYYiuxtttKBZaONXWZcixzuppKBZZONXVZajvytppKBZZOOXVXbjx0tnn' +
        'KBYYPPXVYajxxzjjKBYaOOYWZbkutwnoKBYZOOYVYbjwstmmKBXXOOYWYbjuvtllKBZYOOZWYaitutnnLBZXNNYWZZissrooKBZXOOZWYZhsrrpqKBXXPPYWYZhtsskkKBYWNNZWXYgprrop' +
        'KBYWQRZWXXfvryjkKBYXOOYWWXeqqtmnKBYWPPYXWXftqvjjKBYXPPYWVXftpwkkKBZWOOYWWXdqrsooKBYWQQYXWXewt0kkKBYYPPZXVYftqvmmKBXXPPYXVZgurwjkKBYYPPYXVZgurwkl' +
        'KBYXPPZXVYgvsukkKBYWOOZXXYhsrvpqJBWUPPWVWXfuswkkJBVVOOVZXXfruvijKBWWNNWZXZhqqtlmKBVVOOWYXYgqptkkKBVTPPWWXXfrq0jkKBVUOOVWWZfqtsijKBUROQWVWXgzrvij' +
        'KBVTNOWWWZdtspiiKBVUNNWUWZdstpjjKBWTNOWUWZessqijKBWUMMXUWYdpvpmmKBVTOOYVXYfuvukkKBVUNNXUWaeruqmnKBWTMNYSVXfrurqqKBWTOPYVXbeturllKBWTOPZUXadruqmm' +
        'KBWTOPYUWaertqllKBVSOPYWXZesvqkkKBVTOPYWXZesuqjjKBVTOPYWXYerupjjKBVUNOYWXZfstojjKBVUNOYWXYgssokkKBVTNOYXXYgutujjJBUPOQYWYXi4rsmmJCUOLNWVYem5unpp' +
        'BJSYQRfbXdiypqtt',
        'As4iKT3Qgz/VFbrsAerRVrIQiv4SGMmyAbuaYwLPht3PJRV8Af7kqM08Sfwo/VuJAg4lpIw0Oari4SrJAg0jmDpwGWfgyKnAAgxVh5fn8NkNpAipAepJarEWi21Q5PjvAfoKbvHbl88YEbo7' +
        'AfpLdyShsCBcRhDGAfqNcyVkyDEcWhHIAftTd3dp8LQib4PfAfvVe3fq+OXye4UkAgvVf4grAQa0k7XnAgxZh6kvGVh5sCmuAhydj8nzJZo9vEr0Agxbh6lwHVi4q9ktAgxdg6lxHXk6r+mv' +
        'Agxeh7myHam5vAmzAgxch6kwGVk1s/kvAgxdg6kvHTk2p/kuAhyei7mxJXn6rBpzAgwZg4jtFRizo8lqAgtVe0eo+Kcqe0TgAguWf2gp/Ldqf1SeAgxbi7mwHVnysCwMAgwZh4jsFRjtl9qe' +
        'Agyei7nwJZpz0Ds5Agyci7lvHWm1tCl0Agydi7lvGWm3tCk1Agyci6luFVl1rAjzAgxZi4jsESjwn9gqAgxej8mwHXn2sDm2Agyck8lwHWo5rFlzAgybk8kwGUn4pEkzAgybj7jvFSm2oDhw' +
        'AgyZj7iuEQl1mDgsAhzal9kyHTo2oGkpAi2jpEq9Qi0HAX1NAk3jrHs/Tm4LAZ5PAj1eoCo2NZwA0Ov9Ai0emAl2KWr7wGn1Aj2jpFq/Ri1GBT0MAk3mrItDWm5IBU2HAl4ptMyLdu8HfKM5' +
        'Aj2hoDp8PbvAzOo8Aj0dmAk4MYt+zNn6Aizbl+i1LXr5xKj3Aizak9e0JVo1uEgwAj1gnCl7Sh0CATvHAk1enCq6Th3FAXzJAizaj8lyLVv3xHlwAi0ck+ozMZx71Jm5Ai0cj9nyLYu6zHj2' +
        'Ai0dl+o0Naw+1Lm5Aj1gnBq3QgzE7PsBAj1hnCr4RhzG9RuEAj1gnBq2QgzF9PtDAj1fnAqzOcyC6OrBAi0em/owMYv92Ll9Ah0jmBqyObw86MlAAh1pqJ06agC+No3dAh2suP7CjlNUTvAk' +
        'AevuwS/DnuhaLuEm',
        'JAyJArgDi5AW5AUmLQUQSJOVJHOJUMJZLWcLcgKZgNdhJiiEfhHjiEkjEgkGgkGhjFgkGZjMeiKlhFciLpiGfiHkhEihEcgKngEfhGifEhfFjfHefJreHoeEgeGidGqfHmeEtfLhgFigEihF' +
        'cfLogFjgGfdJjhEggHhfGlgElgEkgEifFjeGpdLzYR5Id5Ay',
        'AGjAGiAGiAHiCHhIHhPIhWIgdIgjJgqJfyJf9Jf/Jf/Kf/Lg7Mf1NfwPfrQfmRfhSfdTfYTgUUgPUgLUgGUgCThAThASiARiARiARiATiAWiGYiMaiPbiNbiIbjHbkKckRdjWdiZeiafhbgh' +
        'cghcghcghbgiagiZgibgidgheghfhghhgjhgihgghgehgehhfhghhgihgihgjigjigiifjifkifjjfhjfgjggjgfjgfjgfjggjgijfjjfjjfhifgigfiffjfgjfgjfejfbjfZigaigbigbig' +
        'eifkhfpgfpgflhfjhfhifdigchgghgnhgqhfphfniflifiiffigfigghgihgkhgjhgihgihgihghhgehgchgcggfgghgglggngfmhfjhfhhfghffgfggfhgfigfggffgfggfhgfggffgfgff' +
        'kffnfflffgffeffgffkfgofgrfgsfgregpfgofgnfglfgjfghfgffgfeggegjegmfgofgpfgqfgqfgofgmfgmfhqfhvfhwfhtfhnghjghhghhghighhghhghighjghighihhihhihhghhdgh' +
        'dgiggikghnghpggqhgphgnggjghfghefidfiffhifhkghkggjhghhgfggfgggggiggigghgghggiggjggkgglgglgglgglgglgglggkggkggkggjggjggjggifgifgifgjfgkfglfgmegoeg' +
        'qdgsdhuchxbhzah1Yh3Wh6Uh8Sh+Qh/Nh/Ki/Gi',
      ),
    ],
    [ // i
      register(128.2,
        'APbmw0//4//69yp2/7+u1+yz5/1uut//9///xu/7/9/9BHSiw2/94/82yslt01+xmklpow82049//////68/////CGKbou43776z3xmn4yxvkijmgt7vt/x8////9913+//8CGJakq4z130t' +
        'uoggqrsrkhjpgo11u149/////767////CGJZkq6y13xqpkbbnonidbZeclxqsx56/9/8320z5+/6CGJZkr6yy1wonmcZopnibbXcakxouyv//89+2ytx48/5CGJZks5xy2vpmndYnsnhcbYb' +
        'Zm0pq/v9/+/970r1/5/8CGJZkt4xx0uolmdYnqlhcbXbalzqs4w////992v9/9/8CFJZjr4ywyunkjYYomkgaZWbZkwoszy//6883zs15//4DGJYio81u0rolhZWjmmfXZYaUfqtry06/666' +
        '4ztu34+9DFLajp31tyqpkfYUllifXYYbVgpuryt7/6795xsr16/+DFLZks3ztvungbQZkjiaXYUYWhvsuw3/83474un04987DFKZkq3ysxqmhbUVhjgaTYUYTdnyv0y/74943yn063+6DFKZ' +
        'jr2ytxrmgbSVhjgbUZUYUepz3zx/44+96zr068/5EDMcin1yutskdZNlkhjUUXbUbiyvzv//+564wn155/33EDLbim1xsurldZOfjiiaWXVXWeqvtzz/1131yroz1764DFJZjp2xrxqmfaRV' +
        'hkhaTYUXScn4x609+0552yty7295DEKZjr1xsvulfZPakjfZVZUYWgr0w57/70475vs14+/6DFJZjqzyrvtlfZQWhkgbTZUYTcl0s219/1474woy46/7DFKZir0yrvsleaQZkmhaWbWaXgq1' +
        'x32/799//1s8////DFJZir2yrwsohbTTilgbTXWbUekx00w//8/52zrr34//DFLZit0xrvtneaRXiogaUZUYUdm0y7z/+1544zp199/8DELaiozzrtvldaPgmlhZZYXYais1332/25784xx6' +
        '7///DFKajp0zquvleZPcmleaWaWbXfo0130/47/7+0py8//+DFKZhq0yqxsneZSWinhbVaXbWgozz9x8/5+//3u397//DFLajq0yruvldaQholgaabXbbjs4574/559950z6///+EELbiozz' +
        'sutldaPglkiYXYXZagq2102/25751vw53+75DEKaipzyrtvldaQfmkfZYaWaaiq3543/35//7169///8DEKaiqyystvldZPgnkfZYaWaZhp2z31/148620x27/96DFKairyxruuldZQgnmhb' +
        'YcXcZgp3z63/4///91v7////DEKaiqyxrtumdZPdlnhbYbWbYgo0691/75//+59/////DFKZitzwrwrmdYRbjohZVbWaYhq29/6//997/3w//+//DFKbisywsstmdYQflngaYaWaZiq5+/5/' +
        '/4788yu47///DFJZht2wrvrqfZSYikhcVZYeXhmx1437//78/6x6////DFKaht1ytvsqgZSZkkhdVadgain09//8//5683u1////DFLbirywstumcZThlmkYZbabelu77////////42++///' +
        'DFKaiuzvrvtndYRflqkcWcYcXhp23/6//////9x7////DFJZhszxqvsrgaSYknifXabgbjmw8758//+///23////DFKaht1xrvrpfZRelokcXbYeXho4994///78+3t1////DGKZht1wrwsp' +
        'eYRckmhbVbYeXgmy5/7///6593u3////DFJZiszwqwspeZSdjojcWcZeZho237////////23/9//DFKZhsyuqvrndZThkqjaXcXcYgq/4///8//9//x/////DEKbhqxvrrtlcYSflniYacYb' +
        'clt95/9/9/7//506+/+7DEJahqwuqstmdZSekmgZZcYeajr80/+/759//+y/////DFJZhr0vrurpfZSflkhcXcdhdkp59/8/95749//4///+DFKbirxurtumcYTgjlhYYcXdZiu/4+//9//9' +
        '70v3///8DEKbgnwuqrslbYUejliXacZcfmu+3////8+//40/9///DFJZhqxtqvrndZSeiniaWcZdZhp1+99///99/7w8////DFJahqwtpvrmcZTdjogYVdYcYgq74///458+/3u58//7DEKb' +
        'iowuqrtmcYUfkmhZbdZeenw/6////8///z6////8DEKbiowtprumbXTekleXZcYebju74////+///82/+//6DFJZipytpvrodZTfknhaWcagYhp02/+//////2u59+//DFKbhnwtprumcYWf' +
        'klhYbeaedmv/3/+//+//7x3////7DEKchlvtqstmaXVfikiXbdbdfmx+6///////8v4/9//0DEJbinwspsulbXUfkmgYYdXeZjt73/////797wt58//8DEKbhlvtpsvmdZVgklhYadYdaju4' +
        '4////7//70/9+/84DEKbhlvsprvmcZUgjkhYbcZbbkt2275/98//2wz6////DEKchmvtqsumcYVgklhYbdZcclu0259///990sy8+/93DELdhlvuqstlaXVgjjiVZabbelw055//+///2y//' +
        '//60EDMegkwuqutkaVVgjheUabeXiqz0+2//5////6////73EDNefkuvruulaUWgkgbTZZdWgq30/8/////+yz88//33FCNefkttrxskaTXikgZTaXcWfp5z6////895w0/8951tFCPdemur' +
        's4pjbTYjjhZUbXcXis7z7//58+81u2///+77FCPdesxpu3oicSdmojZZebdeoz++///////81////53z',
        'Abn+tZ5uMbFMm7SZ9NQqWr9PZrCeBhno9yeZmytOnufVAdm6VxE1DnKdqBRM4MNCUn6QWqLj3PlnD5RIXngVm4iMAgo+c7K5M3WzQpAFqCZ/Ri2OYrOq0TnkD/RGUtRdyodGAiqBg+R9V8f4' +
        'TsEHqHiBXr9Uo5X3Pe4TFf3W3YnnDh/lAhqCg/T+Y+h6UuIIqJkCXtAWn6Z4Pk5PJfzV1NmwIjDmAhqCf/V+b/h8VwLLrMlDYuDYo7a6Nr5MKg2W2Pm0LlFrAgpCe+X9c/g9UuLLqMmCXtCX' +
        'm5Y5Jq5DLh4S0PjuKiCqAgpCe+Y9cAf+VwLLpOnDXuCXl6a6Jr5APj6S2RiyNg+rAgqEfAc/gCjBa2PQyTsLh0IgwEiAS0/5ZrGlFcoIdun3AgqFhAeFjCmDe5SW4UvTo5Rp8LiJh3Nte3Nu' +
        'OnCOlIpEAfpFhBgIhBlDf5ST2UtSl3Ro4FYFUrKSco7e6S38UvRwAhqFkFoOnKqMpCZZBi9euHc3Db2b1WbM6VxOtITwNpLrAirGlHqRqNuPsFceDlBhyLi6Lf2f9Vl+8WyQtKgsOpHvAiqG' +
        'lHrRqNuPsEZcClAhwJg5Iczf7Ug04TxRvJaoHivqAirHoKvTtOzTuGXeJqHl1PiAKh6m/cluBZ5b6Pe5Y7i8AjrHnJtTsOyTvGYdIpDl1PiAMi5o/fttHZ/d8Vh8fAjAAiqFkGqPpKtOqAVY' +
        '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',
        '/GJ5IJxKKrNLmPMjQNgSPdTQZURXUSWUTWVUYVVZWWZWWaWXaXYZXYZXYZXYZXZZYZZYZZYaZYaaYabYacZadZadZbeaceaceaddaeaafWbgSbfPbfOcfPcfTdgXdiddjidkkdkkdkidlfcm' +
        'cdmbdncdneemhemmemtemzen1en1eoyeoufoqfokfnffpbepbfoefohemjfmlfmmemlfnhencenYfnXenaflfflieleelYflSekQfjSfjXfjcgkffkjfknfjpfjofjnfklekiekfekbeiYfj' +
        'YfjafjefjifiofhrehtehteirejofimfimeinfinfinfimfilfikfiifiifilfhofhpfgmfhifiefibgjbgjegiighmggmggkghfghaghWghSggQhgPigPhfRifVifdhemheuhdvhdqhfjgg' +
        'dggbhhZggVhgPhgNhfPieSifVifWifWigVhgWhgXigXhfXifVifTifVjfZigeifkjenidojcoidmidkidjidhidcidXieTicVjebiehielienidpicricricqidnieiiddieZieYjeZjgbjf' +
        'ejfhjekidniboiapibojcmieijedjfZjfXkfXjfajdfkckjbpjbrjbtjbujbujbsicpidmiekiejjdljcnjcpjcpjcqjcqjcrjcsjctjcujdvjdwjdyjd0kd2ke5kf7kg9kg+kg/kg/kh/kh' +
        '/ki/ki/ki/kj/ki/ki/ki/kh/kh/lh/lh/lg/le',
      ),
      register(257.6,
        'ARbuusiYhogggk0/+///9/AYjuxniSspcbXp5/145x//AYjx2nkfmfffgu//++y///AWmu1kidlafffw/255r3/3AVlu0jgZkZccct8071s1+2AUlw1kiYlbbaar450wq064AUkx0lhajbbb' +
        'ar47yxsy94AUjwzliYjebdbs58zxu176AUjxzlhajbbbau690ys183AUitvljalZcbet/3y1t5+1AZhvwnhejWbXo39v51w/94AWftsoeamXbbez9xxxp675AWfrroYYjYcYa18yuxk38vAX' +
        'fuumVZgVaUd73wzzk/3vAWfrsjVYgVXUa44vwwj+5vAVfprhUYhUVSY18tutj30tATfpqgVYgTVSa47tttm0ztASfoseWXhSUUX47tttuuzwASeoreWYgRUTW48qrusryxATeoqdUadPUTZ6' +
        '2puyms2xAVdqqeTcbOUSb7ypuxiz6zAUdoqdTdbNXRX30quwkx8yBRdlpbVabNURSs3sstt14xBSdlocUdYOWOV02qrsrtytBUdnodUaYPWOUy3quurv1uBUcmodUYYQVOVy3rttqtyuATcl' +
        'ncUZYQUQXy2prtnrwsATckmcUYXPUQY05orqorvsASdjncUYXOWSW33nqqqpusBSdjmcUYWNWPWy3orrqqusBRdhmbUXVMXQV33norrossBRdhnbUWVMXQU84morrnstBRdildVYTMUNX0xq' +
        'nvmrsqBPegmcVVVKWOS1ymltopsvBPegocWTZKVNRz0mltomxwBRdhkeVWTJTLY4xnlojqssBRdhkfVWTKUNa7ynmqiqssBRehmeUWUJTMa/ynnqnnuvBRehmeTYVJSLa70oprnlvuCRehne' +
        'SXVJSKZ62potmlwtCRehmeRYVISKc82ppslmwtBRehneRZWJSLf+1tptkpwuBSchkfPZWJTMe9xomsipusCRdhoeQXWIRKa63tmslpxzCRegodOWVHSKc+3rlrlp3zDSegmdNWTHQIc81skq' +
        'ioy1DRegpcOUVHRIX34rkplo0xDSdfocNUTHPIY32qioinxwDSdfobNVSHPIX11nimjmvsDSdfoaMVRIOIY00mhmikwrDRcesZOSVHNJTxykfklhssDRceoYMTSINJXyzlgjghsqDRbeqXNS' +
        'TIOJVyzkfkfgtqDRcdrXMSUHOJTz1khkghtrDScepXMUTHNIV1ymhleispERbdrWLTUHOIUxylfkhkrqEQaduWLSUGOJSuykgkkhrsEQbduWLSWGOJRuykglljqsEQbdsWKTVGOITxzlflkm' +
        'qrEQbdrVJUTGOIVxznflinqoERacpVIXSHOIXxypgpiprnERZcnVIZTIOJY1xojojpsnDSYclWHZTKPKazuliniornBTXfmXJYPMUSj/3t2ykw02',
        'A9g/dITkjFbl1z7+605iSiACjJmQZmVseyADnEyy+hlmAInV0dvtX0AWSgj7Bo4fopAJsa+i3+e4DXdnW4MqJOMpAHrX9dy3XvyFLUBp4d38V+AHqW6ZtyMns/FO9h4UusPzAJrZ6atzLouB' +
        'IS+j8XxvU4AKsb7bv2NsyFMZBtEc42g+AKta8aw2Ps0HOaGxGf57iBAJtZ6WvzQnyDJZJwAcw+j8AIsY2VyySkxCGaPu/anCm7AIrW2W1xTlwEHORs/Ys9cAAIrY3d3yZr4MKLXxEe0CsJAJ' +
        'qa5i50dxCRNGc5Jn3P6PAIqZ5j41e0ESOFf8Ko6R2RAHqZ6j30e2DROFh8Ko+PzTAHqa7i31f4DSRDi8MpCS0VAHpb9j42i6DUTjj9NoIV0YAHpa8i32j5CTTij8LmMTwWAHqZ8h22j2CSSk' +
        'k5JlIOsTAHqZ8g12jzCSQ7k3JmEJtRAHqZ8g14j0CVUYj5MrEHxTAHrb/j58n4EfcdnDU0LW8gAIsbBk7Bo7JiebsKc4WgAjAIsbBj6Dm5LfbSsIa0Vc8eAItbBi6Cm5NdbRsHa0Wc9eAJuc' +
        'Ek8Ep8ShfVxMh7cjFnAJvdFm+Fr+VmiX0Pl/goKrAJwdGm+Et/VojY2QmBisMsAKwdHn/Eu/WpjX4RoBitNtAKweJoAExBasmZ/VuGqzV1AKwdKo/EwAaslYBUtFswT0ALxeLoAGxBdunQDY' +
        'wLvzW3ALxeMqAGyDcwsyBcxSw4Y3ALxfNrBI0Eezv1Cg1U08d5ALydNpAIyAevsIDdzT06d5ALxbNn+Hw9bqmK/ZuPw2Y0ALycOm9Gw+aplc/ZvSw3ZzALxbOl7Ev8Xnjg7WsPr1WxAKwbOk' +
        '7Dt7Vlgd4ToLnzTuAKvaOk5Ds6Ujea3SnIlxQsAKuZMi2Cp3QecYzPhDerHkAKtXMh0Bm0MaZXuMc+alAfAJsXNg1/l0LbZatKb9bn/fAKtXPh4Ao3PecdzPiDjvJnALsYQj6Cq4Rgfe2SnG' +
        'n0S0ALsYRj6Bq4RhfgzQnEn1S3ALsXRi6Bp3QgggzQoEn3S4ALrYRj7Cq4Qhih1SqHq6W7ALrYQj6Co3PfjizTqGp3V5AMqaQl7Do6QhlmyWtJt5X9AMqZOj5Bl4PeihzRoFq1T3ALpYMh2+' +
        'i2LcecwMiAltLvAMpYMh2/h3LdedwOkCmuMvAMpXKgz9f0IbbbvLi/hqHpAMoYJgy8dzFaactKi+foDnAMoYJhy8d0EbacrMj/eoCmANpZKiz+f3GedeuRoDisFrANpZKiy+h2HdcfxRpFkt' +
        'FrANoYHfv7eyDXYcwNkAeoAjAMoWEcr4at+QTXtIe5We6aAMnUBan4Yp7LPRsGa1Sa4WANmT+ak+bo5HOOtIa1Pa5WAQkR7dgEco6CMQsKZ0BS3S',
        'HQdHcSJfLWaGWUGRRENSEOTETUFeUF3cGseItaGziEtgGmgGifEdcGdcGicEreLlfIacMfeFkfGifGhgEggEefFggEefHdfJigFagOVgMjjIlkLhkEgmFfnIgpEiqEnqNdsPbsRfvLaxYaxW' +
        'ZxYayWTzMcxTYyYYzab2VW3WU2PU2PX2Yb3Ye3Pj3Ut2o30x',
        'AXKAYKAaJAbIAcHAcHAdGEdGJdFNdERdEUcDVcEXbEXaEXZFWZFVYGTXGSXGRXGQXHPWHOWGNXGNXGNXGOXGOXGPXGQYHRYHSYHWYHYYIbYHeYGjZGqaHybI3dJ5eJ4fJzfJseJldIjcJnbK' +
        'tcLxeL0fN0gOzhPxgQvgQugQtgRsgRqhSngSmgTkfUjfUifUifUhfUfeUdeUddUfdVfeVeeVddVddWfdWhdWidXjdYleYoeZrfZsfZqgZogZlfaifafebcecadcadcceceecfedhfejfekfe' +
        'kfdkfdkgckgbigbgfbffaggahgaggaggaggaggaffbffaffaegaffaggbhgcggdfgdegddfdefegfffffeffdffdffeffgfgighighggidgiagiagjYgjWgkVglXgmchmghmjimlilmilmik' +
        'ljkjjlhjlhjlhjmhjmhknhkngknglogloglofloelpelpfmpgmohmoimnimmimmjnmlnmnnlnnlmnljnlgnndopboqborcorborbpsbptdqteqtertcrtaruaruarubrubruaruZsuYsuZsu' +
        'ZruaruasuasuasuYtuVtuUtuUtuUtuWsuZstcstdstdstastYstWstWstXtuYtuatvcuvcuvbuvavvZvvYvvWvwVvwVvwUvwUvwUvwUvwUvwUvwUvwVvwWvwXvwYvwZvwavwavwbvwcvwdww' +
        'evvfvvgvvivvjvulvuovuqvttvswvszvr2vq5vp',
      ),
      register(341.8,
        'BMgpcVQNTbztmmgxAQhjcaQZUr2wnoqwAUkjdZRZYv4somtwARikXUOYXp5pmnqsBOhmURMWUj3uortwBOfnWVMVWn0vouq0BOhnXVOUUl5worn4AOgmZWOWUl3ypsm6AOgkaXPXUk8zpqny' +
        'AQhjdXPXUn8xqupxAQgkgXQXSj+wrqn6AQgiiXRXRj8yupn7APfjfWSSRh7xorm0BOfjbVRRQf0umrj2BPehYYQTPhvxspj2BOeiZWQSNgwvmqj1BOeiZWQSNgtslpj2BOehWXSTNcvsmsk2' +
        'BOdfUXQTNfsvnoiyBPegWZQXOfswpph4BNdgUYQUNcrrmnixBOdhVXQUNctrkojwBOegVZRVNdssnohyBOegWZQWNdtslndzBOehVaQXNdvsmogzBOefVbQZPdtuopezBOegWZQXOdvsmoex' +
        'APegVbRZQfwsoodwAPehVbQYQfzqopezBOehWYQVPczolnfzAPehVZQWQbzrnpg0BOdjUZRUPZ0slpizBOdkWWRSPYzpjpivBOekVWRTPWypjqgxAOekWVRURZ0slqj0APfiWWTWUZ0upri1' +
        'AQggXXUUUb0vstmzAOflZUSUSayropowAOflYUSVRbytpqoxAOflXUSVRczwpqqzAPgjZUTUTd0vqrrxBOfnXTSVQczsnroyAOglWTRUSczworvyAOglWUTVTb0vpstwAPglXUTVTc0vptsy' +
        'BOgpWTSTRaxsnvlzAOfjUUSVUdyvrtrwAOfmVUSWSdxtpsswAOflVUSXTcwsosqwAOfjVVTXWcwtpsowAOfkTVSYVcvtqsoxANfoUUSVScvqrtkvANehRVUWUdwsvtmwBNemSUSVQdvqqtjz' +
        'BNejRVSVQcvssrmxAOeiUVSVRcxurslvAOfiTVSVRcyvstmvAQfeUXTTSiytvqutARfdUXRTTk1t1tysASgdSYRWUo/v17zvAYkgQeUgdp596s20ASnsVhVZrj0/0p25AbvmYqisys//8x/+' +
        'AUqjlzjp7v//5v+5',
        'AS7q0/ipFDLTj8ObAS+19JoxIFHYvIWKAUC7IT0FXYe7TxHpAVD8HV0GZab8SvElATA4DTvAWXH3Ll3YAT/2/Qs7RRBvCauSAR+07Ko1LL1k4OkLAQ8z5FktFHpatIcCAQ8z6FktFIoatHbG' +
        'AR919JnzJMrg0RlQAR90AKmyILNewRlOAQ8xEHjsEHIYpLgAAP6uHBhnADHOiDWuAP5tI+hl+BELe/QtAP6uKAjm/DDPiDW2AP6uKAjnADBMlCWyAP6tM/imADBLlCXwAP5sM+il+B/Jk+Ut' +
        'AP6uNAjn/FCMnDbwAP7wPClpCJGPsHi0AP6tN+im/EBIlAcqAP6tN+inAFBJmCetAQ7vP/koDIFOqGjyAQ8wQAmqELGStKl4AQ8xQBmqFLHStKm4AQ8xRBmqFLHStLl8AQ8yRCnqFMITuNm9' +
        'AR9zTEotHPOYySqCAR9zSEotHPOYzTrEAR8xRBmpELJTuOl8AR8xRAnqFMIUuPm8AR8wQ/moDJESrLi0AR7uP9lmBFBOoGcuAR8tP9llBEAOoEcsAR9wQ/nqFIESrJixAT+0TEszMPMb1TvG' +
        'AT/2VGv5RSRj8YyMAS+zSCpxINHYwOo5AS9xQBowHMFXwOl5AT/zREq0JPJc0SpBAT/1SFr5LTOi6a0SAS9xPBmxDJDTqKQ3AT+xQCnzFMHYvPfDAT/zTFq2JRMd1VoKAT/zSEp1IPKb1WmP' +
        'AS9vP/lrCGCQoKS1AS+xQAluCJEUsNbAAS+wPAltCKDTrMc7AS+xPAluDMFUsNi8AS/xQCnxFOGWuPm/AS+wOAmtEMESqLg3AR9uM+koCJBNkGYtAR9vL/lsENBPmHa0AR9uL+lrDLANnFXx' +
        'AS/wMBovHPDQtKc1ATC0QHt5QaPe7bvRATD2TJw8TbTj9fxTAUE5YP3DahawGp1jAVH9fX/KkvmAU0FxAXKAidCRp/uNmPc8AaOEihCWqNLX0ZpKAcQLTf7KmYdp+f5UAYYhGe8FXOljErD1' +
        'ACXnGfJ8ZE7lO/Jv',
        'WHm0ST3SK3ONzRJtUIpWKoWLpXJsZHncKkcJfcFcaEhcHdcEedFbbEecFffHdcFddEeeEggGegFfgGhgHjhIghGfhGhhGdgEaeEaeEegFihGliJfhFghFihHijIdhEiiIliIiiHcgEhhGfhE' +
        'fhEhiFfhEcgEfgFcgEigJljJojLulH0kE3iM3aP3JO3IM3AM',
        'YRmgSjoThuUg0Uf5Ve9Ve/We/We/We/Wf/Wg8Vg6Vh3Wh1WizWixXiwXiuYitYisYhrZhqZhpZgoZgoagoagoafoafoafpafpaeraesbesbescerceqdeodfndfmdfldfldfkefjdfidghdg' +
        'fdhedhdcicciccjdcjedjgdjgdjgejfejeekdekdeldeldeleeldemcelbdlbdlbdmbdmddmeemgelhflhfkffkdflbembemdemeemefmdfmdfmdfmefleflefleflfflfglgglgglggkfgk' +
        'egkdgleflfgkfgkfgkfgkfgkggjihijhhjhgjhgjhgjhgihgghhfhiehjehjfhihhhihhihghhgghhfgiegidgjbfkbfkafkafkafkafkafkafjbfjcfidgheggggfhheihdihdjhdkhdlhd' +
        'khdiidghefhffhffhfghfghfghfghfghfhheihekheliekidiiefifdhgchgdhhehgghghhgihfkiekidlidlidlidlidkidiidgieehfchgchgdggehgghfhheghefhefhefhefhefhefhe' +
        'fhefheghdghdhhchhbghcghcfhcehddgdcgecgedgeegeggefgeegfdgfcggcghcghdghfghihglhgmhgmiflifmifmifnifojfqjfrjftjfujfwjfyjezje0ie2ie3ie5he8gd+gd/ed/dc' +
        '/cc/bb/Za/YZ/WY/UX/RW/PU/MT/LS/JQ/GQ/DP',
      ),
    ],
    [ // o
      register(127.8,
        'AVnfhgiw3057+//6///14//43w3221///////666////AMTbbgmr6//799////+40/837/224///////////////BMRPTQfmr4zz65//5/815/634/29/7/////////8////BLRSUPaiszwx' +
        '0252z/2wr13zwoo0+48////////4////BLRUUOXfx2yux09219yvqyvwwoswu4//////////////BKRWVNXfw4yuz16206yts3vuwowzw2/////////9////BKRSTMbkq3wu//52173ty0wv' +
        'qlzzw///////////////BKRRTLdloyxu+742083rvzvvsl10y///////////////BKSTTLajt4vt873214yqyyuqml0wz5////////4/////BKOLQMe2px0ww45y7zsjsuvnfpuwt///////' +
        '/5//////BKPOQLdqpw8wz74z84vmsvutjlyy86////////4/////CKNJPMeppvy9z25z5yvjsuqpm00t0///////////////CJOLPKfsnv01044z30sjsvqnhtzqr//////////////+DKLI' +
        'OOhktxst44323tqo0rxsj1/87////////+//////DJLINNdktytu11126upjrsqrjq024////////+9/////DJJHNSciu1rpw42y3umkzropwuw20////////8/////8DJKHMOgjuysox52y' +
        '1ummzwrjk8zv+//////////+//+2EHIIKQejr4sou1zy0sisyqqqlr01////////7+////8zEJKHMNdis2tqx21w1vneutlklyvs3/9////////////1DJKHMNeis0upv52w3ypfvzqni/1s' +
        '8///////////9//1EIJILMgitztnu40y0wjj1togm/ur/////////+////2vEIJHLOfhs5wnt22x0ujfwpmijwrq6/////////////51EJJHNNciq4vpu30x0vnfvqklqnsr+/////////4/' +
        '/9//EJJHLOehs6vot1zyythh1omjsrrz/////////4////62EIIIKQejs3xpv0y0xqhqynqqhry08////////3//6/6yEJJHNMbhr3vqu0zx1yoevsmoootw//8//////60////6DJJHMPZi' +
        'r0wrvzzz1sohqonrdo/y996//////5/////7DKKHMNdhs4vpv52x2xnewpkjspv2460///////////+xEJJHMPbgs4uptyzy2slitnmqfoy5150//////7///8/0DJKHMMais/wquyyx2vme' +
        'wpknnmqz42z+//////2//779DJJHNMbgq/wpu1zw2voetnkoknu138x///////4//588EIJILOfjs9yqv1y1zthq0ptompv61z//////7z/////8EHJJLKchp9wps2yzwtjh3rnhkqt59z//' +
        '////9////347EJJHNLbgp7wpr01uztlesqkkgns68+///////6///574EJJHNMagq7upt0yvzsjfuqkljpt58/+//////4///+/9EIJIMMbhr/vpt0xzwrgj3omilov/65//////93//651z' +
        'EJJHNLZgp+vpt1yt0vodrtkmgos2//4///////5/+7/7DJJHONZgq3vqtzzw0rlgsrnphqy56/2//////6/+//41DJJINLbgq4wpt0zyysji0tnjjqx/65///////0///420EIJINMZhr2vq' +
        'tzyyxrhgyrnieow55+3/////95//+/0vEJJHOMYhp1urt30v0rlhssmmcqy28/1//////8/88/7xEJJHOMYgp1wqry1xzsnhrtnndpx38/3//////3//697tEJJHOLYhp1wrt00w0slfqsml' +
        'boux980//9///5/86/82EJJIOKZjnwxtsz20yqljurplamsw6/3//////+2//4xxEIJINJZknxwssy13wpjnxrrkalr4998/////77/+73wzEJJINJZknvwttyx2wogo1pqkblq6/65/////' +
        '///+/7t0EIJIPKXjmuwvtz50xpkjrwtmbyv3/78//////75+/61yEJKHQKVkoxvvvz012tplptpqbkvv8/3//////96985yuEJJHPLYknvxvt192yrkkyurmfrq2/8+//////36+41xzEIIH' +
        'PKXjnvvuty44xpikxsqpixwz/57//////548/2uxFHJJNHYlovvyuwy4xncpzmniono8/3///////28/5yy4EIIIQJWknuuwuxz3xpej3pmlilly736//////54//4yyFJIIQIXmmtw0tzz6' +
        'xoepxppnfot/7/+///////86/7yxEJIHRLWmlsvyr0533pgnuqmrgjq/76///////4+86+1vEJIHQJXmmvvxsx03xodl5qophlo/68///////5//++4zFIIIQIXlnuuwuyz5ypdnzpnmhkm/' +
        '5////////37+//6wFIIHPJXlmtuytyz2xpclznmnhkn+3/+/////71/9872yEJJHPKXlmtwzty7+zqgl2rppmnp382//////82+//+51EJJGPLWknuxyv0453ronuuuujv05/69///////+7' +
        '851wEJKGOMXjnwyvu340zrlnuuwqhu/1699//////47/+//2EJKGOMYjpxvwtzz2yphp3srrkos/9////////4///+63EJKHMKajrzssuww3xperynokjmv//////////8///711FILJJJbi' +
        'y2qszxv20qgv2pmlst7/////////////5246FGLJHNgk0zqw/35/yir/66p857////////418/8/6/24',
        'Abn1DXvu6VTl2qe/IMaOc5+Ujx6BjbH+r3BJXlHWGnQkAbq6DTPoJWvLTl/Ls9XSa0GZ2ExFfdkxi99IeuDYAZ+lAcu+IUSnOZwOXsDXu/e4p8Sm9MDTcdqkf++Rm/rC4kKqAcs8HTRiOWtH' +
        'NoBWn7Yor6Up9KIZdVKUvDPdkBmsxpL5Abq5ESQfNQtDJi+Si3Pjl2Qi4FDXhhNV7QOZp8jvx2TfAbq6ESPfMPxFHhAUj8Qml5Qj8HCZkkRVPlXYtCjx/8UZAbr9HSRfNg1I7pIcqLey3Oas' +
        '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' +
        'UuQhAoBQp6LnKnGkBazR5Yu9V5OxAJh4cNVqBEVHn2JwJhHcAnBQp4LnKlFh/Z0R5Wp1W5Jm7Ja4hNWjH/ZKozJtHc4PAoBQr3NqKkHg/b3W8Wnxf7Ol4Mb7ibbEDCfFk1KnIg5KAmAPozNr' +
        'JdHg/c2Z6Sfuf3Nh4MbnogsDMMbnXwFnJZwMAh8JdY4amJj/Ek6e4RVxiz+h7QZlwiExV/Yp9f8EKZ7N',
        'IAeIAaIFTIHMIIIIJJILIIMIIMJTQLJTMRUKMVLcXJQYGZbEpbPuZRXbGfcLraGhbHYdGkeIrdHUdIWfHbeGddJVfKagFyfLqgKegIghGqgGXhHbiHmhJlgJdiHdiHgjGlkHqkHsmIjlKYmI' +
        'plIqmK3nHqmGpnIjnGqnHtnGrnHmlMflJglJqlP3kU3ii3cy',
        'AAJACKAFLAHMAINAKNAMNANOAOPAOQAPQAPRAPRAPRAPRAQSAQSAQSARTARTARUARVARVARWARWASWASWASXATXATYATYATYBTYJUXRUZVVZSWaMWaGWaEXaJYaPYbUZbUZbQYbKYbIYcIYc' +
        'MZcSZcYaccaccadXacSadQbdQbdRcdUcdXcdZddZcebddgdepdfzdf4cg2cgucgkbfbcfYdfXdfYefXefZdfeefldgqdgrdgrcgpcfndgldfhdgeegaefYegYegaffeffhfgkfflfgnegqfg' +
        'regodfhegadgUefSfgTfgUffVfgWffXffZffbegeefgefgefdefZffUefTffVfgXgfZggZggagfdggjgfrgfxgg0ggzghvgiqgilgiigighhehhcghchhdhhfhgihglggpggqghoggighcgh' +
        'XggWhhYhhahgbigbhgdhfhhgmhgohgohhnghlhhiggehgdhgdhgeigfigehgdihcihcihejhfiihjhjjikjiljinjjpjiqjjpjjnjjmkjokjrkjtkjskjokjjkjdkiZkiXkiYkickigkhlkh' +
        'pkiqkiqkjpkjqkivkj1kj5lk5ll2llxlltkkqkjqkjrljrljpljmljiljhkiiliklimkioliqljsljtlktlktlkslkslkrlkrkjpkjoljnljlkikkiikihkifkhekgekgfkhgkhhkhkkhmjh' +
        'qjhukiyji1jj6jj+jk/jk/ik/ik/hl/gl/gk/gk',
      ),
      register(256.4,
        'DIFWgpozxnhomhr7//6/68DKEVtpmwxd4qd05//731+/ELDcqvrx5dz7gx/+/2u282EIEetrr20i62dr4//xt00zEGFe2nu1yqxsfi7//sp/4xEFFe/mz60tupfj//9ym+/5EEGd3l57zrrm' +
        'hm///3r+22FEGdxn76xotils///3u597FEGevtzyw4sily//44u968GEFexsx3zx/tv3///05+67EFFkmpzxwdvnap9/0vw6+2EFFjqsyvwd3lar8/zsv72zGEFjwmv2xkuiZw//6vm330GE' +
        'FkrnvvujxmY39/3vr321GDFiqnvvukulZ0//1tq014HDFhpouvrjtibz//wtp023HEFfmpwusfqidq//wwlzz2HDFelqxtsgpjdr//wum141HDEekrzvrgnfcv//uqlz2xHDFdlqzurfogbs' +
        '//vrk200IDFbksxssdnjZo//zrkzxxIDFbjr0vreogbr//xqj1yuHDFbjrzwqgmebt//vol00vIEEajrtrucqnVl8/2oi0wyIDFajrxvqengbr//xoj1yuHEEbisywphkcYv/8rnnvysIDFY' +
        'iqwvpbmgYr//xpi0xtIEEZhswvoelcYx/8tonv1rIDEYhruvndkbXv/6uonv0rIDEXhqtwmaldZu/7xojw0oJDFVistrnYmfVn//wukvvuJDFVhsttnYldVr/+utjuxsIEEWgssvoZmfXs/7' +
        'ttiuxuJDFWgruvmZneVq+6pqkrvsJDFUhrrsoYkeVp//qrotvsJDFWgqrxnXleXr/9ponswpJDFUhoqtmXkfVn//urkzvrKDFUhnqulWkeVm//uph0wsJDEWgmrzkWjaZs/7uojxyqKDFUgm' +
        'ptlVkdYo/9uuiyvuLDESjqoolUjgVo5/uwo0yuLDFSippsiUjcWr/9osl30sLDFThppsiTjaWs/8ork42sLDERjsonkVhdVl5/tqk3xvLDFRjtoojUgcWn98qqi7wwLDFQitonjUgbWm77po' +
        'i2vwMDELkrommYjgSd09yjox0xLGDIfmnmmcicRcz80joqx0MCINfnrrhRhWTq/1mmjs6oLDFQelssiUeUSy7ziitq+pLCGPelttiVhVUx9zkgoq5qLDFQektriWgWTw82jhrq4rMCGMfktr' +
        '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' +
        '3pj3pj4pj6pj8pj/pj/pj/qj/qj/pj/pj/pj/oj',
      ),
      register(347.8,
        'JBmlmycnex7sq/w6KBhklzcqex+qpyxzHBTjm1foci/v7vvtIBNplwspley92+z0KCGbkt0cmhm//1x/MCGYgy1Yisk/5sm7LCGYf2qagdn/3spyMDEYg0oZicr/3wrtLDEbjxndqiv/s34t' +
        'EDMiorehip///v0/EDKflmZbWi/1w3vyEEHfolWZVh8ss1ryFDKdlmYZUn/zqww0FDKemocZVp/wqquzEDLdlmaYTk/vnrszFCJeooebXp4woqryEDKfnpeaXr6vtnu0FDKdnodYVq5volt1' +
        'FDKgnqgbXq3wqov5FDKgnrgdYr5zqnt4FDKfnqfZVp4xnnv3EDLglqeYVp7ztnt6FDKgkqgZVp4zoqvzFDLglqfYUm62ostyFCLgkqgYVm5ymuwyGCJhksieal45qqw2EDLgkrhaXm6wopxz' +
        'EDLfkqeZUm81tms0FDKfmrifXp7ywnu2EDLfnreaXl9zwmv0FDJhluidZo9zvmu0EDKhjqeaUp/1xlpyFCJgkpgaVp72plwzEDLfkrZZUr/vusuvFCLejsfZXp6xpltvFDJgltieYo71wmv4' +
        'FDJgltidap53vmv/EDLhkugaYp51spx3DDLfksdZXo65umw+DELfktaYVn62wmsyDELfmrbZWn64vkw/DELfmscZVn44smw4EDKimpgZXj1+zj13CFLflubZUn32smv3CFLhlqeZWk86um12' +
        'CFMgnrdZWl64xo05DELfkudZVn2z/ntxDEKhmqgaXk667iv/EDKmmphYXh78six2CFMhnseYVk21xmzzDEMhmwdbTm0x4lv2DDLgmwdaVnzwunuwDELlmqhaWg73tjw3CFNinudcTk2wsnzw' +
        'EDJfptXZVn4rsoswDELgnydcUo0vwnvuCENfn0dcTp1uupyvCFMfo0ecTl3wtoyvCGNgmugeTf60ms9tBIPhhvpeZj65pr2xALRlexmnXk44tk/yAMQek8imak//uq79AZVpnsyros//sw/3' +
        'AOSvpw42zw//2z//',
        'AdXAkn57N78kAXVdAeW/jn9+PS6j+XWXAfVAioYafRBv+cmOAcUiTcT4LE884VrRAeXgNWC09B2I8GWbAhgpRj7pwLz9/GZoAfbiGEwGVWYsKYllAbVa/Cp5JIPlDQbZAZRW9DszFAIfADTV' +
        'AYSpJiCHaKGm89XUAZYyRnHOcaHqs5MSAaZyQnGMYYHoutLWAZYvPnGMXbLi0wLhAYWvPpHOagni61OqAYWwOqJOcjom72QtAXUvLoGNZfnh3wGlAXUvJnFNZeoh2yIhAXUwKqHPchrl63Qt' +
        'AXTuHnDMYcmh0tHnAWTtFlALWakfxqDnAXVwKqHQdhtm7zRuAYWzNtMTgo0u/6auAYWzNtMUgpzvA4ZtAZX0OuOUit2zE5c1AYWzLtNTiw6zF7f1AWTuEh/KYKTnzd0aAXVyIoKOdlxq9+ay' +
        'AYY2MtQTip4wGBg9AYX1KrOTgo3xGAb7AYX1LqPVhn5vCCf7AXX0LrOUik4x/Cf2AYY3PuUWlr/5GHoLAYW3OsTVkr+2GGmEAXW4OtSUjp+7HAjDAWTzJnNPdeyuB2VzAVSwFhEKWXrl4wLt' +
        'AVSvEgDJVXrk3wIoAVSyGiHLXavm40NuAWS0IkJNZfyq42S0AXT1IiILYdyr40T1AWS0HfFIVYvmzyQzAVRxEaCESSvfvsOqAUPu/U97MKJbqfRnAWRzFYDERQ1pyrOmAVRzGaEFRRrhptIS' +
        'AWS0HaFHSSujluLNAYU2KcIKWX4znyVwAVQyDVCCRPsd3tJvASMt7L2xD56B7JToAVQzFUEBRL0pR1PSAZV4NeLKXZ5xw4amAaW5NdMNWY50v3bkAYS1JXGFRPwoetGaAZU4LaIITTyrlyTY' +
        'AbW7NpKNTWzro1XZAaW5KfJMPSwqjySXAaW5IZHMPNwqgyRVAaW5FVGLOHvrcwQTAaV59QCDKCorXqUOAaT73K/7G8gzQ6gcAYOAzFU2du26+vbNAVHDvMQIY763PrTEATFEoQQZX9WxUtTB' +
        'AS/I4RVlh0TtT2TE',
        '3Xk3cTzXgIeeIeaIWQIZPIfNIlShcIvYI0XFpZJkgFncIakGejEehGYkHYnHdkEhhEfkEhjEdkGRrIcmEhiEamFfjEbmFmhHgjEqeLhgFalGYkHfhEidEkbFgbEfaETgJhaFccEheFnbHTfK' +
        'QkIffEqdKsaKagGoeI3cFtbJsbKraKpWInRHlMFgKGbAJMAK',
        '/bh/bh/ch/ch/ch/ch/ch/dgydgkegVegHfgAegAegAehAehAehAehAehAeiAeiAeiAeiAejAejAejAfkAfkAgkAhkAikAjkAjkAkjDjiUhghffodfqcgscgvbhybi0ai1aj0ajybjvbjsbj' +
        'pcimdijehjfhkghmfiofipeineilfihghdhhajhZjhZkhbjgeighhhihhhhheihbjhZjgZkgYkgXkgWlgWlgYlgbkgdkgdkhdkhejhfjhgjhhihhihgihfjhfjhfjhgjhhjhhjhhjhhjhgjh' +
        'ckhXlhTmgQngRngUngYmgamgclgdlgfkghjghjggjgdjgbkgakgalgckfekffjfejgcjgakgblgckggkgjjhmihnhimhijiigihfjhhjhlihqghtfiqeilfhhghdhgbigajgajgajgajgajg' +
        'YjgYkfZjfcjffifghfhgfhffiffkeflefldfkdgjdgidgidfhdfgdfgdfgdffdfbefXffUgfTgfWgfbgegfehdffdfddeceeceecfecfeefehfeleeoeepefnefjeffefaffTgfOifMjgNjg' +
        'QjgUifYiechefgehfejffmffqeftefvdgvdgsdgodgiegdffagfbgfehejgeoffuff0eg5eh7eh5eh0dhwdgtdftdfsdfsdfsdfsdfrcfrcfrcfqbfqbepaepadoZdoYcnYbnXanWamVZlVY' +
        'lUXkTWjSWhRVgQVfPVdNUcMUbKTYHTWFSRBRNAR',
      ),
    ],
    [ // u
      register(128.2,
        'AQVmvvs22668/////7/45/8/7//////+//////////7/BKMbikep/8+/////9/1vuv7/+/+/////////////////BKJWgeWm7yz+713+70yppjw35489////////////////BKKVecWm2z0+' +
        '7z2430sfrnsu1xyx////////////////BJKWfcWn/y18601630qinhsw1xy0////////9///////BJKXfcWn5yz94z391yqkkfuw0xxw////////////////BJKXebWo/y0860263xsjkeuy' +
        '1xxw////////////////BJLWeaXo8x048z174zqgoitu1z0x////////////////BILYdaZq+y079z243zoilfxw2zzz////////////////BIKXdabo8zw141y32vogjcvwzwwv////////' +
        '////////CHJaabcn15v83yz1wwehghwsuzw/////////////////CIHcZcYqz2z64y1xsvZhirouu0x/////////////////DHGaXXZosxz0zzzxundihuuzxz2///////9/////////CIGY' +
        'aXYqxxx4wyz0wsdcfdtqvvx3////////////////DIGfZaYtt1332z0xrrYigrrurvx///////+/////////DHFdWTbmpuxwww1xsgddhvrsx1//////////////////EGFcWWYpqxz20xww' +
        'snYedwqvrwz///////8/////////DHFdYYYpt0342xzyrxWfgsqtsvx///////8/////////DIFgZZZst4331xywtrZghnsrruw/////////////////DHFbYYYor0554wzyqvWgfqsvsuz/' +
        '////////////////DHFgYXYnrz105yzyqvXfdssuru0/////////////////DIGcZYawvz16zzzzwvcedkusuxv/////////////////DHFcXYXqsw262wyxrpWgdsrtrtw/////////////' +
        '////DHGiZZZqs4541z1xrqXhgxrurvv///////////////+/DIFdZYYqu46510zxtrZeemtpquv/////////////////DHFfYYYosx11200yrtXfetswtv1/////////////////DHFhZYYr' +
        'uz141yywspYeesrqptx///////////////+/DIFdaYXrv123z0ywurZcdktopvx6////////////////DHFhYYZnr02040zyrqWfgvqxsvy9////////////////EHFcXYYrrx411zyxsqVf' +
        'dsqtqux/////////////////DHFfYYYnsy321x0zrtWeetpurvz/////////////////DHFfZYYns2322xzxrqWdfuorquw9//////////////+/DHFgZYYms0232yzxspXdgtospty/////' +
        '////////////DHFeYXasw0570zzyxvbabivnrwu/////////////////EHFfZXZou1116xzxsrXcfrpqrtw///////+/////////DHFgYYZps03z2yzwtnWdgvotrtw+////////////////' +
        'EHFdWVapqvzx3yxxvjVdftrtrtz/////////////////EHFdXXZouz2z2xzytnXcevntstx/////////////////EHFdXWZos0405x0xtoXceunrstx7////////////////EHFeXWamry2y' +
        '3wy1vmWefsputsx///////////////7/EGFbUUdpqu0xy0yzyhYdlvptvv3/////////////////EHFbXVaqu1203xxywnYbcropqru8////////////////DGGZYUfswx231xzz3peZcluq' +
        'sru7////////////////DHFeYXbqs0004wxyvjYbbunqqqv/////////////////EHFeYVbosz012vxwwjZactnoppu/////////////////EGGiYVdorz104yxywkZcdtorrqu/////////' +
        '////////EGFeWVaopvzv0yx0uiWcfxorrrx/////////////////FFFeVTbnnuvxyyy3shWakqopqt7/////////////////EGFdXVZppy1v1xx0siWcbqlqoot+////////////////EGFg' +
        'YVanpxzx1wx1shWddqmrppx/////////////////EFFdVTbqouxwzxx7qeXbjnnopu3//////7//////////FEFeWUamotxvyyx5riVcgvoqqrx/////////////////EGFfZUZlpwxxzyz1' +
        'rkUeeroqnpx7////////////////EGFgYVampzyv0xy2siZddtlooqv/////////////////FEGgVTcoouwvwyz1phYbemmmou2//////8//////////FFFfYUZlowxtyxz2qhUbbqmnlpu9' +
        '//////5/////////FFFgZVaknwwuyyx1qhUbcpnomqu7////////////////FGEgaUbkpvwvxzy6tiWbbmlmlqw7////////////////EGEfaUblqwv0yyy5wmddgoloory9////////////' +
        '////EFFiZValpwxxwyy1qhWeduooosw///////+/////////EFFhXUboouwxwyyxogYcdqmmqw2/////////////////FEGgVUaoquuvww0vmdZbekllpu+//////////////8//GDGhTUbq' +
        'qvvxxy4sjXacrlmnsv//////////////////GDHeRVeopyxzyx0qgVgfroory4//////////////////',
        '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' +
        'f4MbvJlDZt/bhA9xW4MyTgwpRi8IAm1DxHX5a7d5a0V0d1JWrxf7Tm3Sf06qzDE7mM56jCttAn1HzJY7c/k9e8bHl+MgwhtJcu+Wc30ouHC8pV34WB+yAn1GyIW5Z9f7Z2YBg4MauFjAWrAR' +
        'c34ov79WzYxfDU39An1GxIW4Y8d7Z1YBf4OZwFkAXsCSi3BnXxAb3Z6i+d6BAn2FxJY6Y8e+a2ZAi7Sc1FoEbwHXoCE0U5Wj/c6k6mDUAm1CuHX5X6c7WyX5d4MZy/m/WrARp+G7V2ngtWtY' +
        '3uyMAm1FvHW4X7d5W0V/c1FXsDj9Sm4LWzYJb1zVvVif5Ps7Am1JyJX5b8h7Z5YDg5EetVrBWq4MczhGg+AlgbaqIkraAm0LzKY8c8i9a8bFi6FfuVtEZv8Igth7a3GjSvFoLotfAlzNwGV6' +
        'Z5e6W4Z/c1AarMo/Vp6EZTe5XoFfH0DiAJ1XAixOs/O1U0VyMtUxITp0czEWou8OnMuVmpfcO0Lm7K5F',
        'uAfNFaIJQIMJIOHIPGIPFIQHIRIIUHSYMgZGpaJNbJddE4dPuaNgdKdeLjdLifHafLkeLgfKZeHjfIegHXgHmgKmfIihFehEbhGWhIdiJihIqgFhfGfgFmhGydHYfNKiKaiFTjJYkNskH0iH' +
        'fjJelF4kLqkNglJcmM1lKgnFeoGZpKYqKlqQzoM4nL4nR4nY',
        'uEPkGQaIRUKRNMRINRDPSAQTARTARTASUASUASUATUATUATUAUUAUUAUVAUVAUVAUVAUUAVUAVUAVUAVUAVVAVVAVUAVUAWUAWTEXUFXVDYUAYWAYXAaWHaXSbYcbZhcaicagcagbakbbpbc' +
        'pcciccWcdPcdNdcQecWecbecdfcgednfezef/eg/eh/di4diudhodhmehkeggegaffXfeXfedfflffqffpfgjffeegeffhffhffeffZffWfdafehgfogfpfgkfgdffYffafegffkgfjffeff' +
        'ZffYfebgegffjgfiggegfdgfeggggggggcggXgfVgfYgffggmggrggtfhqfhmfhjghighighighhhgghgfggehgdhgdhfdhgbhgYhfVhgUhgWhfchgghgghgdhgahgbhgehgihgmhhpgiqgi' +
        'qginghkghifihghighigghggfghfgggghighlggpghsfhwfhyfhvfgpfhhfhYfhPggIgfHhfKhfQhfWifYhgaifaigZhhXigTjhOigMjfPjgYjfijgoihqihsiiujixji0iiziiwijrhjlij' +
        'fijaiiZjhajhejhjjiojiwji4jj7jj6ij0jjqjkkkkikkikkgkjbkiWkhWkhclhllhvki1ki0kjukjnkkjlkglkglkfmkfmkelkdmjbmjamjZmjYmiXniYniZnhanhdnhhnhlnhonhsmiwmi' +
        'zmi3mi6mi9li/li/li/li/lj/lj/lj/lj/lk/mk',
      ),
      register(258.8,
        'APPnwx66oaonq4////////AaRo6z3yhcnw3///8///7/AYRp841vflux////6/////AXVt933wjpu2///////7//AWRs7z23gkvw9/////////AWOs3y+1beut3///6///7/AWMrzx9vdcnw' +
        'z/////////ATMnuu5unklvx//7/6////ASOjvt3vpnlrt//3/w///6AROjtp2vnkjtw+/2/w///yASNmurzsnjiwz+/593//76ATNktnysmmiv1//2/0//+1ARNhsmwtljiuy//y/v/+7yAQ' +
        'Neskvsgdlqt6/36s6+7vAQMdrjtqeclot6/38s9+5uAQMdqisodaims9/7/x//70AQMdsjsodbjmt+/6/z//61AQLdrhrnbZhls+/6/y//61BPLcriroaWhlt//8/y/+8zBPLcsjrmaXglr/' +
        '/5/4//62BQKcskqlXVcmr//3/+//5zBOLZriqlXScks//280/95wBPKasjqkXTajo9/z+0//4uBOKZripkWRago//v8t//5vBNKYqiqlWPZfo9/v4o//+0BNLXrhplWOYfm59w2o//+wBOKX' +
        'phpkWPWdj5+t1m+95sBNLWphpmWLWdk0+x1r4/8zBNKXphomVLWck26u0n5+5vBOJYohojVOVci67t1m/81pBOKXpholWNWcj36u0k9+4uBOJYohokWNXcj58u1k/83sBMKXnhomWKXcl4+x' +
        'zm785uBNJYohokWMXbi46u1l+62rBMKXogpkWLYcl1/yym786vBNKXohpkWKYcly/zyk386wBNJYohokWMYbk2/vyj863uBNJXnhokVLYbl2/xwj352tBNJXnhokWLZbl2/yxk253tBOJXnh' +
        'njWNXZi29vxj952rBNIWmiokWMXZj1+xvj352sBOIXmhokWNYaj1/zxi251qCNJYliomWKWclz/3xmz63rCMJYlhokWKXbk1/2wlz31rBOIZminkVOVak2/0wj34zsCMKWmionWKYbjy/61q' +
        'z62sCLJWliomWKYbjy/5yqz41tBOIamjljUNUZj0840l+2wnCLJVlgnmWLXaky/71q021pCLIWlhmlVLXZk1/3xmz2wpCNIYlhmkVLVZj1+01i61xkCMIWlhmiVLVZl0/y0i30wmCOIXlhmj' +
        'TLTYj1923k52umCMIVlgmjULVYj0/31j31vnCNIVlgmjTLVXj1/3zj41ulCMIUlfmjTKUYj0/34k53xnCNJUlfmiRJUYk2936l53vnCNJUlfliQJUYl1823l53voCNJVlglgNJUZn1642n31' +
        'urCOJVnhleLJVao2632o20vuCNJVohleLJVao1933o4zvuCNJVohldLKWap1/53n40uwCNKVtilbIPaeq051zr6yowBNOVmhjaIacly432p31xx2',
        'ADknGkoWxuuCSZ1MmPCWvHAKkuQs/h65EUcjoEVZAdqFARhyXxFkz1HcoruLEhPwpVATh0a2Lo07Oju6zbRuc3FdATj0c2Ot58RpzHOdZ/c6EbASl1bxPx97QpyPNbz8Z2DVAOm0YtTvA9Oj' +
        'tOBIuwOoEPAMn0XsTvBAPdrN+Lr0KpFPAMp2XvTzCBUfsHJUr7LtIZANq3ZyW2FFYlwMFZwDT1SjANp2YxX2JKWm0NBW0/V4ViAMp1XxY4OOan4NDa2/Y5ZlAMq4X0a7UShvBMHh6Je/fyAN' +
        'r6X2a+bVm3IIKq9TjHn9ANr6X3a/bWp6LGQu/VnLs+AMr7W2a+ZVq5LCTt/QoJq5AMr7W2Z+YVq4KAZs9MnIp3AMr8W3a+ZWs5MAjz7PnLs6ANr9Y5b+aZv7OCl5/WrQzEANr9Y4b/aaw8PD' +
        'i5JXsPzGAOs9a4b/bbw9PBi4XcvPyGAOs/b5b/bcyBTNl+XkxS1MAOs/c6b/bcyCTLk+WmwS1NAOsAd8c/bbzEVNmAXq0W3QAOtBe+dAdc1HaYsCZv+g+XAOtBg/fCfe3KdbuCbzDlFfAOtB' +
        'fAeBfe3JcctAaxDnHgAOtBfBfBfg3LegzGc6EqKiAOtCfCfChg4MefzIe7GtLiAOtBeAeDge2JbYsAauDrIdANsAe/dBfc1IaVrAXt9nEbAOsAeAeCfd2JbWuDYv/oGdAOtBfCfDgg3LdcyH' +
        'bzDsLhAOtBfBfDgf3LebwFbwEsLhANtBfBeCff1LddyGZzArJgANsAdBdBdezJbd0FXz8pGdANs/dAcAddzIabtEVv7oFdANs/cAcAdczIZbtEWx6oEcAMs/cAbAdbyHYasDUv4mDZAMr/cA' +
        'bAdbyGXXqBSr3lBXAMr/b/b/caxGWXpAQq1jAWAMr/b/a+bawFVXm+Qq1iAVAMsAcBb+dcxHVahBVz5nDbANsAdBcAdeyIWbkBX07pFeAMs+cAa/bawDTVh7Qp1g/VAMs+cBa9bawFTXc7Ru' +
        '3h/XANs/dCc/edyHWafAX5/mDZAMr+b/a+cavCTPe6Rd7d9NAMs+cAb/aavEUTW7Ts5e/SANs+cAbBbaxFVSd+Tt5fBTANr/c/bAbZxCTMq8Om2e9OANr/c/bAbYwCTLq8Qn3d+NANr/b/b/' +
        'bXvARIo5Qi2b8KANrAb/b/aYvBRIo4Pj1c8KANrAc/cAbaxCTJq6Qn3e9MAOrAeAeDdbzDVJt+Tq9hAOAPsBfBgFebzEXJuBZsClDQAPsBgBhHfbzFYIuCevHpGRAQsChCiIfZzFZItEgwKu' +
        'HTARrEhCjJfYyFbJuHkxLyKWARrFhDkKfYzGdLxKn0O1OaASsGjEmLgZ1IeN1Nr4U6WeAUsHrHpNeX4KgQ8T76nBahAWsJ0MuSfgERiRDjED3agN',
        'IAluDX4DL4LG4IG4IJ2IInFHbEEdEErLElPFeQEZQEcSEgVEgWEeWEbXEgYElcHeaEkcGhcEddEfcEifFaeHbfEkgKhgFfgFbfEigJegFdhEhhHfiEeiEijIhkGgkGZjIdjHjlIXkLYjKonL' +
        'ckHglIloNmoNprLloMnpMqqKrqHvrGytK1uO3uQ4tR4sa4to',
        'AHLAIKRJKfKJtLJ3MI/NI/OI/PH/PH/PH/QH/QH/QH/QH/QI/QI/QJ/QJ/QJ/QK/QK/QK6PK2PKyPKuPKqPKnOJjOJgOJdOIbOIXNIXNIZNIdOIhPImQJpRJrSJsTJrTJoUJlUJhUJgUJfUJ' +
        'eVJdVKcVKaVKZVKaWLbWLcWMcXMdXMdYMeYNgZNhZNhZMhZMgaNfZNeaNeaNeaOdaOcaPbaPbaPcaPdaQeaQgbQibQlcRmcSldSjdSgdTecUecVfcVhdVjdVkdVjeVjeWieWheXgeYfeZeea' +
        'debcebcecdecfechebiebifbhfbgfcefdbffZfgZfiZfjafjbfjcgieghhggkgelhekheigehgeggfggfgggfggeghcgibgjbgkcgjegjggiighighgghfhheghfghfghehhdhidhifhighh' +
        'hhghhgghgfhgfhhfhhfhhehhdiheihgihhihiigiighighjghjghjghjghjggjgejhcjiajjYilYilYilaikdijfiihjhijfjkfikffjgbjiXjjVilUilWilYikcjjgjikkinkhnlhklhfki' +
        'cjiajjbijdjjgjjjkjlkjmlkllkklkjlkjlkmmkpmkqnkqnlpnknmklmjlmjlmjlmkmmkmnknnlonmonmpnnqnnqnnqnnrnornosnotnpunpuopvoqwoqxoqypqzpq0pq1pr1pr2pr2pr2pr' +
        '3pr3pr4pr5pq6pq8pq+pq/pp/pp/pp/po/po/po',
      ),
      register(347.0,
        'BKMlhhVLWkl15+o1BKVtjmTRfjx44wz2AMappmQbqk636q+yAMdrxlQeoj3z7o8zALbswlSeqi1y6r20BLcrwkPfoj6z6q71BLbrvlOcoj6y5p71BLaqulPcpk6y5q4zBLarvkOcpk7y4q60' +
        'BMZpuhKhlo843r6yBKYqunNYoi425u31BLXrtpRXkj233x13ALXrvoRXlj433w24BLVsxpSXjj573u00BLWrwoQWkk763v00BLVqwoQVjj672tyzBMWqxnNVml693r00BKVpwqPTih681tvw' +
        'BLVrypPVkj782twyBMWpwmLVmm692q0zBLVowmLVll681qy0BLUpwpOThi772uvzBMVpxnMTkk782qy0BLVovmLUkl762qx0BMVpxpNSij755tx3BMVoxnLUln782pyyBLUpwsQTfi665xuz' +
        'BKTrusWZbh086wv1BKTqutUach1+5vuzBNUnymKWkn993nxtBLTpxqMRfh/79tuwBKSsvrSceg294vtwBLUqxqOYhj978tuvBLUpxqNTgi/77stvBKSsvrUabfx93uuzBMVpxpOVgj/58rxw' +
        'BLVpwpQZgj/54twuBLTpzqVbdh093ussBKTqzpTYei884tsrBLUpzoQVfl/66pupBKRqypUWdi+94tvsBLTp0qRXej763twoBKSqyqTZdh973ssqBKUp0qSZfj954ssqBLVpzoQXfl/56rvq' +
        'BKUoyqRXek954rupBKUpzqRUej863tupBKTqyqSYfi984strBLUpyoQVgk/65qwqBKTpypSUfi873rwoBKSoyoTVgj885pvqBKUnwmPSbm655junBIQpwpTVdj393qtrBJPqvpSYei574qts' +
        'BJPquoRXgh873qrtBJRoxlOUam/54kumBJSnulMTYk950jumBJSmukMUXk860jtmBIRntlOSYl/55kuoBISnvkPUZo/94kxoBJUruiLXZn/92l1mBLXpmeKcZl6+5p4oAMkjnpYeis//8z/r' +
        'CFNhzpbgm6+//t2t',
        'AVZ9V+hexBOGjICpAXaDYGmezRPQsWLqAYiPcWul/bUrHkZgAZrTjd33arn2axSuAavWph89hwq8i6V4AbwYsk/Amzs/o/c+AbxZtlABn0uBpCcAAbxYtkAAmzsBoCa+AbzaumACmyrDrEbB' +
        'Ac1dypCGp0uK2JuOAazbvmADhvpCqGXEAYwWqe7+Qlg4X6JrAYxXse8BTmi6a+NxAZzZwg+FXqm9dES3AZ0bziAHZtq/gIU7Aa1d2kCKcwuBkNZAAa3g5nEMh00GrTgJAa3g5mEMf00EnSfH' +
        'Aa3f5mDLfzzCnQdEAb5i7pELj14IxXlRAb5h7oELi13GvVjOAb3g6mEMg11ErThJAb4h7oEMh13HvVkOAb5h7pELg13GvVlNAb4h6pEMf12GvUkMAb4i6pEMf13HxVlPAZ0e1jDLWwsCrTgH' +
        'AWwXsO48Ifag+k4VAXxZtR89HfZgBj6bAa5j5qFNkyJT8axXAa4h3lENewpHvUfFAY0cyb/JWpf7S9QzAY0cyc9KWoa6T9PyAZ1f0eCOZtiCYIa+AYzdxZBIUpi8PAR2AZ1f2gDNbtkDZKa9' +
        'AZ1g4hFNfwoFdKbAAZ0f4eEHeunBbDW7AZ0f4eBFfsm/bBV6AZ0g5gBHktyDeHZ+AZzg6eAFkrwCcGY9AYzg8d/Ejpv/bDU7AYye5c9Agnp8X+P4AYye7d+Aioo9Z/S5AZzg7fADlrsBeCX8' +
        'AZzh+gDGovvEiHcCAZzh8fDGnutEgGbBAZyf5dACjqn/aBT8AZzg6gCHotwCfHYCAZzh8gCHpuwCgIaDAZzg8gCEptvCeIZCAa0h7jEDtvyDiLdHAYye2c+7hln6QBJ6AXxawX33YeeuJyBr' +
        'AXxbwY46acatE09sAZ1h6hBEvwx9vIkHAa3j/mFHx34CxNmMAa3j/mEFw33BvNlNAa1h+kDEu0y+qIeFAa1f8jCEt0wApHeCAa2c0h/CrxtCqGg/Aa0Rtf76fpj+m7dzAWuJeh46ffY6n5Zx' +
        'ATWGX7f/3MI5s9J1',
        'JFgJPWTZMbbGebEgcEgcEgcEjdEtbLiaGagHciFbiFejEfjEnkGjfGijEqhIqgIjgEpjHqgImhEqhIffHRiEZjIriKkfEYhIhkGjhEXhIhjEghEcfFcfEhgEceGefEbfGbfGggEidEfdFbfF' +
        'hfEfeEgfEkdEWeITgGXgIlgFoeGnbGlaElaEpYJtTMzAM0AQ',
        'ASnATmAUkAVjAWhDYgKZfPafTbeWbeYcdacdbddcddddddddeddfdefdegdegdfgdfgdfgdggdggdggdggeggeggehhehiehjeinekqelsentdntdnqcnnclidjedhaefZfeagebhebhecie' +
        'biebhebhdbhdbhdbidciedieeifeifeifeiffifgigiihkijnikpilohlmhljgjfhhehggigiihlijnikphmqhmrhnrgnrgoqgnpgnogmlgljhkjhjkhkmikpimqinrhnqhnphnohnnhnmhm' +
        'mhmmhmohmphnqhnphnngmkgkfgiZhfUhdRhbRibSicTicVicZidfjgljjpimrinrhppgpmgokgnhglegjbggYheXheYhedighijkiklimkimihlfhicggYheXhcahddiegifhifhhghhfghf' +
        'gheghefgddgccgcbgcbgccgccgddgdegeggfhgghghgfgefgcffcgedfedgeegedfecfebfebfdbgdcgdcgdbgdbgdcgdegeggfiggifgifgifgiegifghegfefceeafdafdbfedgefgfggg' +
        'hgghghhfhgfgffgeffdffeffggfifhkfilfikeiheidehZegWffVffUgfUgfTgfTgfTggUggXhgahhehihgklglmfmnfmnfmofnoenoenndnndnmdnmdnlcnlcmkcmkcmkcmlcmmcmnbmobn' +
        'panqanrZnsXntWnuUnwSnxQmzNm0Kj1Hh0Cd0AY',
      ),
    ],
  ]},
  // m5
  {lead:true, vowels:[
    [ // a
      register(129.4,
        'ATfgWgqcYhh0102lgpuig/0mk3zms3uz3wu9/589/+96ASlaWXbZXm103072/71tyxpq012x51162w28//////89ARyfYXYdblnrw/32u42xuxxsq9/5y4y71u878//8+///AQgWgYZanmvs' +
        'tz2ys80z4nqnw7//94764w24////////AOcRUYdjjlxw418/65/vlwxss0/29yx8210/////////BOZOQXYWkeowt1//wx3vmsvnp15595y/81y6////////BOWLNTZRXkopt6zvv03tovrp' +
        'u753/wv/232/////////CNTKKOWPWfenpv0lk6nfgkjhovvrqnxy1t5/////////DKRMIMYPXakjnxylmwleejjfwuppqs3rsu5/////////FIQLGNbMacimpsrintgZbdajttpnmqswty27' +
        '+//////4HKRLEOPLabhmqwmhnliZdcblroijmusrq0/+///////9FJQJHKOPVbfhlvqlhzjjYdeajxslnjqwwq7036/8////EMQJHKPOXbehmupjg3fdWabcizpikiprvqyw2///////FMQJ' +
        'GJMNXbegl2plinkfTYYZflrilkmquqtz0/6/////FPTIHJOJVafgj1qlflodSYYZdioeihkorrsv129/////HLQJENRLXdefqqphevdTUaZbjnhjglnrpwr9////////JLRJENPLWdefoqph' +
        'evcVSYWZhmihffkmmot00/8/////HMRIFKNMWaeekvpjgleZRWVVdglihfmmonvq2/79////HNRIFMOKWbeeluqihlcXQXUWfflihfkonort27//////INRHFPOLScdijwrjhkeZQXVUdemk' +
        'jgnnlqnxw/09////HOSHFMNKTcfhiwvkimlcQVWXagjnjgjopmtyz897////JMRIDZXMVedgupnieoaSUXYcfkmifhqmmtw1/38/////MKTHDcYLVcffsqsjgrbUUWXegknhffpolpuy/179' +
        '////JMSHDSUOUddfmopigpaWSVVedgiegbjmjnpv1246////LMTHDacMVbffvpphfpZTSVXdellhcepmlrt0/229////NLVHDYfLWceh/oojjobSUXZeemknbinlosy8925/////MLUHCbdN' +
        'VeegvqnjgsaVTWYfellibeomnpvy9z7+////MMUICYdNUeehsqojhsZVSWYgellhadllmosw3047////KMTHDSWOSddhlqpki2bXRVXZcgmieZnknoqz1722////LMUICZdOUeegsqnjisZU' +
        'TXYhemnjbekmopw073+5////MMUICdfNUeehxqnjjnYTTXaefnnjafllmqz1817/////OMWICecLVefj8pokmlaSVZafgnnnZjmopqz7563/////OMWICccLVefj/poklnbTVZbggnnnZinn' +
        'pqy75/5/////OMWIC2eNUefhyrokksbXTYZhfpqlbfqpquz3794/////LMUICUaPSfdiprnlj7bVTYZofmqmffmqqss9z/27////MNUICYbOSedhqqmjixaVSXYlenojdflopqw21362////' +
        'NNWJCteMUeei6qplkoaWUZahgnolZgpnpr06/56/////OMWJCidLUedi/rokjoaVUZbggmnkZgonpr28/28/////OMWICdcMTeehxrokisaXTYYhfpokafpqquz18277////MNVICUaNSeei' +
        'rrnji1aVTXYugmpkcemsprr22867////MNVJCUaNTddgqspjj0aVTXXofmojddlqnqp02976////LNUIDRWNScdgmqpjj2aVSWWceiojfbkonqtz3825////KNUHDQWMScdgmpojiybXTWXa' +
        'dhnlhcmrpsu06627////LMUIDSaNUcdfoomigwZVSWVgcgllecknmrs03343+///MMVICSdMUbceppnihwaVTVVfcilnhemrptuy54+7////MMVICWeMXccevomihsbUTWWgdmloefqtqysy' +
        '359/////MMVJCQaMWaeeoppiircWSVUZcflijcmurxrwz74+////KNUIDPWKTadgmpqiipdZRWUWadlgoeouqxw49577////MMVIDTgLXbfdvonhgrcTRVUbafgjddnomvsv0v38////MLVI' +
        'DReLWaedpooihrbWSWVfbdhgmdksntzwy106////LMUIDQbLWZcdpoohhsaVSVUfbcfekemtqwry445+////MMVIDRfLXaedtnphfrbURVUcbdegecmomttwy004////LMUIDPXNWaddqnpi' +
        'hqaVSVUdbchhkemtpvsz2/6/////LMUIDQaOXbddtmmhhtbUTXXeeegijhrurzz6795/////MLUIDQbMXcedtoniguaVSWXdeffghenpqu3z6+4/////LMUIDQcNWbecrnnhfrYTRVVaeefg' +
        'gcknnpxv2469////MMUICTeMWcedunmhfoZSSVVZefgifeoomosu12+/////MLUJCVgLWdeeuonifpaSSWWYdehkefronrrw12//////NLUICcpKXdeg6omihlaRUXXbcgkoeluqqrryy3//' +
        '////OLWIDXaJXdei4qminiZRVXTcbmhkdkqousy275+////8OKVHDVXJXdeixtljqiaQWWUdclhjdlrotux469/////8NKUHDTVKYdeit2kjqgcQXXYffkkhgrruuzx74///////NLTICSTN' +
        'WdfkuulkseaTZZeiklpjp+v104/9////////POQICQUQYfiptslkpeWZcajipnomzuyy96/////////6',
        'Aqax23RFZb9wOpd9SuYKIePh05CCoU97xyUFN6rJxY/tAnWp/5SKtXFs7rxoZnbHHeLnlGDgli2zo1JeoBoS6ZuUAmJiA9TRycJt20wippdJ2MLSgH/Yp2Z1CkGrgTxXHgqRAnIe67TO9hO6' +
        's43j/ll+bAdMdF1ac5aw6KdrhbzMDqrWArKg48WEYir2v+Jj87i6ZAiJYuJrR+au0MEsgh3O+ipNAtMj6CaBXfqq3F3kh0c7LbkDRnIpdCikmJYkqn6Ozi2RAuPl9NjFWgSlAA8yQATt+h79' +
        'NRvKY4TumRfdsr9Cto2kAvToEVqNcEW8W2G/UKNk9auAa/jAWuJoEa57HN6GmtwlAxWtLarYpMmKmPAVpZ6WoLnyV3b5VpQiEb/n+SBYorXeAwXvKb/ZuPuMtZ/dwYCdyUu8oPsHe5f0OhGj' +
        'tZBarV2ZAsWtGW9PpIkEgKuCsLf14o4u/YyNhzg2NdCEUg1UjDmFAvVuIZ0WrLqLpQzXyG8nr9gzNdv4Un6tBU/DYcvVhAj/A0YxNe4fyV1WzcAk6rFlyNm7YYq/e1MvOoBn8AIa6nVEA1a1' +
        'RhCn5c9f8kTzPmi7RqJj8XBl+k8c6fxXy5Cd+yWDA1b4SgCq6d/h6JV1QirOPkCd1R2bzWuPtOoHh14TqtCRA3e8WjDyLoSuKDpLkg3YoMnAnLuOsGoLpHoEfHxMRrIKA4e+YlF1NrTxNEqN' +
        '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',
        'dAIaAGXDEVFDUHBUJAUKAVLAVMAVNAUOATOARPAOQALQAIQBGQBERCERCDRDFSEHSFKTHPTJTTLXTMbUNeUOhUPkUQmUSoUTpUUsUVwUW3UY/UZ/UZ/Va/Vb/Vb/VaxWakXZcXZXYYWZYYZZ' +
        'baacabZabUbcNcdIceFdeHdfLdfSdfaefhegmfgnfglggiggeggbfgXfhUfhRfiPfiQgiRgiSgiTgiSgiQfhOfiMfiKeiJeiLejReibeilfhrghtggthgqhgjhgdghZghZfhaghdghgghjhh' +
        'lhhohgqhgshgthgshgqhgnggmgglgglggkgghggefgaegYdgXdhZdhcdgfeghfgiffjfglggnggphgshgtigvigvigvigviftifshfphfnhflgeigegfeeeeeeeeeeedefeffefhefkffmgf' +
        'phfqhfrifrifrifqifoifnifkhfhhffgfefffffggfggfggfegfcgfafgXfgWfgVegVegVefWegYfgZfgbggchgdhgeigejgdjgcjgdjgfkgikgikhhkhckhYjiVjiTiiThiVhiYhidiihji' +
        'jjikkiikigkicjiajhajhaihcjhejhhjiikiikigkifjidjhbihbigbigchgfighigiigiihhihfjifjifjihjjijiijijjikjiljimjinjipjiqjiskiukixkizki2ki4ki6ki8kj9ji/ji' +
        '/ji/ii/ii/ih/ih/ig/ig/ig/if/if/if/ie/ie',
      ),
      register(262.0,
        'MLBWbhxslnfdmdcdmx//59LMBUag/pijceladgu07/15KIBSch2nikaikVdh731971KHCQdixnpiZjfTajz686wzLGCNeizmsiYjeTZmu1/3z3MGCNei1mskYieTYlr4/1xzMGCNei1lrhWm' +
        'hTYlr8/0txNGCNfjylqeVogSZlu6/yvzMGCMfl0lreVmiUblw7/xw1MFDLglvltcXhhZglzw7uv6KGDKhkqlrVbvddjpu+wuxvKGEHimqmmQlpbfi7t/tptmLGDKekurwZaudZez7/0qq6PG' +
        'DIcm2vsbUpeVbw7//uuuOGDHdlzutZWpaZf44/1rszMGFFsmsniUqmVmo1/9wsviMHFEvm2ngUqoUjv1/3ystjNHFDimspqYdwZipw//1xvvMGEFgjspvWZzbhlu//3xw1NHGDklxnjWkqXp' +
        'x1/61uwkNHGDiivmnXhpWmuy///wtnLGDKbgwqsXWxfZhy//5stxPFDIchvprWYucaix//9uvyNHGDjksloXdsVky1/63xsmNGGEjk7lhXetSkzz/34wslMGFFfhrlybXtdgos+//2y/NFEI' +
        'cfxmocYgnbis8//xwxNEFGfhrlscXhlgno//8yyyNFHEekpoqfYhmltr///40xLDGHbgpmtfYfhhps//7y10LDFJbfplteVeigor//+xy+LDGHdhpkqeWhfkxn//2uytMEIEkjukhaYglj4x' +
        '//40wlMEHFgiukiaXfiiyt/9/zuqLEFIbgsmufWYcokv7//1yyQEGFcjxmydVZcpnu8///wwMDGHkkoikeXgcl6r//43wvLEHGkptjcaXehg0u/12zypLDFIhhpjseYhdjur///2y3NEFHeg' +
        'slxdWaciot///0vvMDFKliohkcWgep9p/+05svLDHGolwidXVdeg1u/300spLDGIhjqjkcWggjvp//411vLDFKlkujnbUgfhrk//2zzwLDGJrntjeZVcfd4o/8z41wLDGInrulcZVdcbxm/8' +
        'w1xvLDFJnuuleYWeccso//x64wLDFLvttlhYWfgioo//0z4wLDEKjlumnbVigflm+/8u1tNEEJhmwmqZUijZin+/7twrLDFLjnrjgYVgfknm//0tsuLDGI5uskbVTgZdwk//yuvsKEFItvrl' +
        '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' +
        '8bl+bl/bl/bl/bl/bl/bl/bl/bl/bl/bl/bl/bl',
      ),
      register(351.8,
        'QAVd2iUcbhhr8183MATcvkWcXjcv53/xLBQbsnYcVda3/v9vLBPbpnYeVda2/u4tMBObnkXdTea8+z0xMBNephXcQmaz57xuNBNhtgVcVjav76u/NBOktgVbWfbr+5t4OBNmsgUcUfcr+3p2' +
        'OBNmuhVbUebm/4n4PAOsyjWaVgZi/+q3QAP5wiWZXgYf/8pzRAPuwiWZYhXf/7qyRAPtvhVaXeXf/9r0RAN0tgUaUdXg//r4QAOttiUbUdYg/+u/QAPpxkVaVeYd/7t8RAQm0kUZWfYb/6t9' +
        'RAQm1kVZXgXd96u/RAPl3jUaZfVd/7x/RAPl1iVZafWe/8x/RAQm2jVbffVc//24QATk0iVbggUY3/00PAUlzhWbigUZ4/xvOAVmziYbhjUa4/wuOAVl5hXcfgUa8/twOATk0hVchfVb//wt' +
        'OAUjzhUdjfUa//twPAUlzgVdjfVZ+/rwOAUl1gVdifUa//svOATm1gVejeUa//stOATl0gVdjeTZ//tuPATl2gUdkdUa//urOASm1fTelcUa/9xqPARkyfTekcVa/9zqPARkzfTgkcTZ/8yp' +
        'PARkzfSelcUb/+1pPASkyfSflcUa/+0oQASkzfTfkcUa//ypPASk0eSfmcUa/9yoPASk0fSflcVa/9zpPARlyeRfkbUb/70nQAPkzfReiaVg/4ypQAPk0eSdjaVc/64oRAQl1fSelbVb/91o' +
        'QARlyfTfjcUa//vpQASlyfTfkdTZ//tsQATm2fUfjdUZ//trPATl1fUeldUa//tsPATlyfUdmeUZ//ruPATlyfVdnfUZ//qxPATm1fVemdTZ//pwPATlzfVdleUY//qyPATmwfWemfUY//q1' +
        'PATlxfWfmfUZ//q2PATk0eVfkdUY//p0PASl2eUflcUZ/+puQATmzeUfmdUY//psQASl0eTekcUa//tqRAQk1eTdicVa//wsRASl2eUdicTZ//voRARm0eUckcUZ//ypRASlveVgkdTX//so' +
        'QATjyeWhhdUZ//sp',
        'AO7V8JhY0su3uCmBAM4S1AbXrqguZrk3AP5X8Hor0AAd/he0AR5bBSxz7GIbBooAAS6dEW13BLPdFurIAR7dFVz1FGNUCnmGAP5cDStsF5HH6YfGAN1b9Mlh+z8zkBHfALzc6Khd7y3ud8Ea' +
        'AM0e6Lif+04va/IbAM1f5LjhC26zTBMZAN3X6NmmI5+6SFUfAP5F9QrsQ/FDaOfrAP6G/TtuSAHFnTduAP5/ATrsP+FBrRWpAO3x+PmnK6A6hKRiAO4v/OnoL9A9bLWkAP50AQruREGEgQep' +
        'AR96FWz4dQWTtl0CAT/AIb6AmXee5x+YAUBEHfAFsdlmC4FjAVDJDjFLwltvMAMrAXGNDoNT2y69XNc7AYHQFsTY85CHhToAAYGREtVZ+5EJlRnDAYGQFtUY94BGiYjFAYGRJuVa+4CGfYkH' +
        'AYGRHuWb94DHiVnGAZGTGvXc85FJmVqHAZFUGwXc86FJkVrIAZGVHxYd76HKjWsKAZFVHxYc66HJhVrJAYFVIwXb64FHcVpIAYFWLxXc53EGZWoIAYFXKxWc43EEXWmJAYEXJxWc41DDWVlI' +
        'AYEVKwVb40BCRTkGAYEWHwVb21CDRUlHAYEWIwWa31CDPUlHAYEXKxWb31CDPVnIAYDXLxVb30BBLUmGAYDYPwTa3y/+MQnEAXCaOuPXyt53QJl6AWBZHsOVur3zXHd0AWBZFsPVus514Ha1' +
        'AXCaEvTZyyB+8NhAAYCaEwWa01FDLSlGAYCaGxYb13HFMVmJAYBZExYb13HFKUmIAZBYCxZb54JINUoIAZAYBxZb64IIRUoIAZAYBxac64IHQWoJAZAZCxbc66KIUZqIAZAaBybc46LJSZsE' +
        'AZAbAycd26LJTatCAZAbAybd15JHOcrCAZAcFzbd24IGLdqBAZBcHyad23IGIcpAAYAcKyYc11EBIap9AX+bGvUZyx/6BWm1AX9YCsRWut725PdwAX+ZBuTYww+7EQh2AY/bBwXZw0ECLRm9' +
        'AYAeCybZx3IFPUrC',
        '0QN0SM0QH0RF0TL0VM0XG0ZF0aJ0bM0cLxcHwcGxbHycIydIvdHtdFqdEodGlcKgdNadKXfGXgFYgGZfHZeHYgGYgFYgFZhGahHbgJcgKdgKcfKcgJchJchKfhNigMjgLigMfgNchKajIZjG' +
        'YjGYjFXjEWjEWjEWkEXlEYkHbiIdiLghOihMigNehNbiKbkJ',
        '/Wd/Wd/Wd/We/We/We/We/We/We/We/We/Wf/Wf/Wf/Xf/Xg/Xg/Yg/Yg/Yg/Zg/Zg/ag/af/af/af/bf/bf/bf/cf/cf+cf9cf8cf7df6df5df4df2df1df0dfzdfydfydfxdfwdfwdgwdg' +
        'wdgwdgwdgxdgxdgxdgydgydgydgyegyegyegyegxegxegwegvegveguegtegtegsegregregqegqegpegoegoegnegmegmeglegkegjegheggegfegdegcegbfgafgZfgYfgXfgXfgXffXgf' +
        'XgfXgfXgfYgfYgfYgfYgfZgfZgfZgfZgfZgfZgfZgfZgfZgfYgfYgfYgfYgfYgfYgfYgfYgfYgfYgfYggYggZggZggZggZggaggaggaggbggbggbggcggcggcggcggdggdggdggdggcggcgg' +
        'cggcggcggcggcggcggcggchgchgchgchgchgchgdhgehgehgfhgghgghghhgiggiggiggjggjggjggjggighighighhghghgfhgehgdhgchgchgbhgbigaigaigaigaigZigZigZigZigYig' +
        'YigYigYigYigYigXigXigXigXigXigXigWigWigWigWigWjgWjgWjgWjgWjgWjgWjgWjgWjgXjgXjgXjgYjgYjgZigaigaigbigbigcihdhhdhhehhfhhfhhghhhhhhhhihhihhihhihhigh' +
        'hhhhhhghhfhhehhehhdhhchhbihbigbigbigbig',
      ),
    ],
    [ // e
      register(129.0,
        'AYfSTcgghleXSakqieeqlmjitrlo2//+1z7z6/766666ASeZbjnljkfcakstvolrwzonv0vw675/////6///////BKQSXfplhkncTcnxwosrznmmmtwsqrz//////6//////BJONSchlidcY' +
        'Teoswqkq3sqpptz5xw19+////8//////BKNMScfjfbbXRckmrkkpttojirxz122///////+/////BLONScgkhabXQblmwnijsurhgmstsxz28/////9/////BMPOScjlhecaXcjuxlgertmf' +
        'emrqprrz+///////////BLQNQXejeZWVUUZmpkjgoqpmlt2ytusx7///////////BKPMPZehcXWUQTYjogfdowompt72wsqy+///////////CLPLOYeidXVRNPUeicachnhddmvxxx28////' +
        '//+/////CKPMOYffZVTQMPVgieXbgmjjlsxsrux337////788888FLLKPXdbXWSMHQbdYVWbfaVWfpkijmv19////6/+++++FKKJOXdbXYTMHQcibWVZgaYXdonklnu35///////////ELMJ' +
        'NZfeXZUOJPXiiaYcooiefvyust2+38///+388888FLLJOXdbXXTMGRefaWWcidbaiqokls132/////+/////HLKJOWeaXWSLGQbeZUSZeYUUeliefksv0////7//////GKJIOWgcYYRLISab' +
        'aYYbkcZaouqnotz18////8//////JKKJOWcYTRNKIUbXTNRXaWUZjjfbentx9//96//99999IJKKPYdZVSNKHTaWUOTbeZWYkmjegoww5//+68/+++++HKJIOXhdWYRKGRaaZYZbjbYZptrk' +
        'jpvy9////9//////HLJJPXjeYZRKGRaaZWYckcXYoqpiiotu3///////////GLJINWfbWWTNHSffdYcgljedovwusu014///55//////HLIIPWhbWXQKHRZaZWXYhYVWmooijqv0///978//' +
        '////HLIIOXicWXQLISZYZWXZiZVXlonhjpv0////////////JLJIOWieXWOJHSaYVPUYaWUZklkghlqx9///////////KLJIOWhdWWOJHSaYVPTWZWSWhjideiou5///98//////JKJJOWgb' +
        'VUOKITaWTNSXYVSWjihcehnt5/+473/+++++JLKINWkeWYQKGRYXYUVXdYTViijeehmu5//32+//////JMIHNWjdWXOJHSZXXTVXfZWZkllghkqy////////////JMIHNWldWXPKISZYYVWX' +
        'fYTVhjlggjpx7//4+///////KMJIOWjdWUNJHTaXWQVYZXUZkkjfgkq0//5/6+//////KLJIOVidWUOKHTaWUPTWXUSZjiidejqy9//0/9//////KLJIOVjeXUOJHTZWUPTWXVTaljidfjpx' +
        '983v/9//////KKIHNVgbVSNKJVZVTNSWYUUbjgebehox86109///////KMKJOWmeVVNIGRZXVRTVaVSXighcceku6/6z67//////KMKJOXldVUNIHSZWUPSUYTRWgffcccis471v369/////' +
        'JMJIOVjbVVOKHRXXXTTWcVSVdfhdecgp1/7z48//////KMIIPWkdVUNJHSZWUQUVZUSahfhfdcir3/+376//////KMIIPWkdVUNIHSaYWSVVaUSaihjgdciw8/9199//////MNJJPWjcVTMI' +
        'HSaXUPSTWQQahffaZYgx74xw877/////MMJJPWgbVSLIJUaWTOSUVPQbjfdaYXgy51sx64/88888MMJJPXfaVRKHLXaWTOSVVQRdjfcaYYh260tw33644444LLJIOWhcVSMJKVaXTPSTUPPb' +
        'jffbZYg240ux33+66666LMJIOVhbUSLIKUbXTPSUUPQdifeaaZh230tx34966666KLJIOVjdUTNJISYXTRTVWQPbgefbZXfz773z67/99999JLIHNVicVSMKLUaXTQVVYQSeiggdaYh3+0wv' +
        '48977777KLJIOVgbURLJLWaXTOSVVQRehdcZXWfy0wsw48/88888KMJIOWldVSLIKTaZVQTVZRRfkgfcaYg162tv8//+++++KMJINWicURLILUZXTPTWXQRfkhgbYXfy3xrr16//////KLJI' +
        'OWjcUSKHLVbZUQTWYTTknjidbZi35zsu4+//////JLJINVicVSLILUZYUQTXZTTlokkecZi494wy38//////JLJINVjcUTLILUZYURUXYSSlokkebZi23zsw3///////JLIHMUicUSLJNWbZ' +
        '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',
        '/AA/CA/EA8GA2IAuKAnLAhMAeOAaPAVPBSQCQQDORDMRELSEJSEISEGTDFTDDTDBTCAUDAUDAUEAUDAVDAVDAVEAVFAWGAWHAWJAWKAXMAXNAXOAYOAZNAZQAaTDbWPcZYdbceccecZedVec' +
        'OdaIdZDcZBbXBbXFbXKcYPdYReaSebTfcTfdTgdUgdWgbafbfgbmgdrhfuhhxhizhizgiyfhwfhsfgnffjfegfefgefgeefebfdWebRdZOdYPdYReZUfaXfbYfcZfcafcbgcdfchgdkgelhf' +
        'lhglhglhglhgnihoihphiphipghnghkfhhfgfegdffdffdgedhfdhecieciedieehehiekignjhpkhpkipkiqkhpkhpkhqkhrkhtkhukgvkgtkhqlinljlkjkjjkjikiikijiijfijchjahj' +
        'Zghcggfgghhhiihiihiihhjihkihkjjlklmlomlrmlsmltmltnltnmtnmvmlvmlwlkvlktkkrkkpjkpjlqjlrjlrjlpjlojlmilmhknhjohiqgishithjshjrikpilnikmikliknhjohjoij' +
        'ohjnhjmhjngjogipfhpfgoegoegoehndhndhmdgmdgldfmcfmdfmegkehjfhifhighjghjggkggkgfkgfjhfhhfghffhgeggdggcggbggbfgbfgbffbffbefbeebeebedbddcddcdddddddc' +
        'edcgddhedjedmfdpfdsfdwgd1gd6hd/he/he/he',
      ),
      register(261.6,
        'IFJYfIIaSPWivqZekz////HHJddGHnWUclsiYkr6////GDLfkKKgZahuwaaor9////GDMejNNgTTgttWZrw//888GDMedQQeRRfurUaq8//888FCMedTTcRRdoqVamx+////GCMbaRSdQRdo' +
        'qWagw7////GCKYXQSgRTcmpaaer6////HCKXWRSgTTalnbbfo3////HCLZUXbcRSZllbdn4z+444GCOWQVcaSVZjkjj02/1uuuGCNXQUZZSXajhjrxu+1vvvGCMYPRWcVZYiajutw/3000HC' +
        'KWQPSeVXUdahos1/6777HCKXOQUdUYTcekvr0/5666HCLWLOWiWaUcigpw189333HDLWLOWiXbSapbltw96zzzIDKUMOUhXYPXuZiuu93zzzICLVMOUfWYPXtakuu94222ICKUNOTeWXPXsb' +
        'kvt/4333ICKUPOSdUWPYkdjss/7444ICKTQMPeSWSabbgos//555ICKUQNQdSWTbaahqs/+444ICKVRRUaRWTcccltv//555HCMYPRWaTcSbfamv0//333HCNYORYaSbSahalw5/+111HCMW' +
        'NQWcSZRZjalt3+7444HCMXNQXcTaRZkWis0/7zzzHCMWNPVdVaQZlVgpt/1zzzHCMWNPUeUaRZkWhpy/7zzzHCNWMOUeUZSakYkr1/4222HCNXNOSdVcTbkXiqy++444HCNXOOScVeTciVgo' +
        's+4000ICMWPNQdVaUdjVgqq/4555ICMXOORcVcUdjVgos/4333HCNXNOSbTaUchYkrz/8222HCNXNNRbTZUcjansy+2zzzHCNYNOTcUbUcjZkpx/5111HCOXNOTbTaTbidou0/zzzzHCQXNP' +
        'UcTZSZidqu2/z000HCQYNPUgVbUZieqt4/y000HCQYMOUhWdUamfpq2/y000HCPZMPWgWcXbgfpm3/1555HCOaNQYhVaXbdfpn6/0222ICQYNQYhWeZZciqv//xzzzICRWMQZhXdZYajqx//' +
        'wzzzHCOZMQYkWeaZXhtw//0yyyICMWOQXkWcYeVanw//1wwwICMWORZiUcXeWboz/+0wwwICPWMQZfUbYUVeqx//y222ICOWMQYfUcZWVfrx//z111HCOaMQZhUeabYhsy//1wwwHCNaNRae' +
        'SfZaZepy//1zzzICOYLQaeSdaZWgty//wwwwICPWLPZfTcZWUcpu//z333HCOWLPYeSbYXVftu//w000HCOVKPYeSaYXVdss++v000ICOUKOYeSaXWUbqv++z222ICOUKOYeSaXVUcqv9+xz' +
        'zzICPTJOYeSaWVVetu87uxxxICPTJOYfSaWVVftx+6txxxICQTJOZfSZWUWgt1/3qvvvJCRSIOccSZWWXgp4/5x111KCSQHOdZSaXVbjq9/4/999',
        'Abb+16wip2CTVuu3CXtQtOAeZ+w2pll0AOY2t1Kg/C/TAeZApzUp73BKg2vrTy99EgAcX9TwSn21/KetqpNtT4/gAaV6PqQhsx5LXdct+ePl10AaU5QoSgqx6NZbbs4cPt39AaV5SnUgtz8K' +
        'ddfs5e5C+DAaV5SoVhy09EmllsCe2HCLAbW7Tocl64FE0ztuKm44FYAdZBZkns6BXKB411MrCPRrAgcPfiu4HOjSWNK6NqAQXwAifRiiy9PYobZZWyU3dwm/AhdHgZs3HTdVOJHl2n+Tr4Af' +
        'a9bTjt2LXv5++TzPoG92AgbAdVkv5Pb65O/W7bpTAvAidHhcp2GZlEKcglHuPjkuAieGhdo2EZmBSbXrHsLhgtAidBfbm09Xj5PaRqBnHYQrAhcAfbm07Xj3IZRq/nGWKtAhc/falz5Wiz9Y' +
        'No+mCOJVAhc+eamy5Uil7WJm9bAKHSAgc+dcpy8Rhf9TIm8X9NGUAgc+ecqz7Phf9OJk6Z6KGWAgc/fcq05Sil9LKj3d7IGTAhdDigq39Xl8DQUp5oCQL2AjfIlks7QdpDLWcy+wMWU5AkhK' +
        'nnu+VitKWdg8R7bipDAjgImks8SfpIUZb3B2PdjDAifFkim6JdmGSXZ09zIcgCAjgJmln8ThoNXbe6G7VlpKAkhLnnp9WkqOZcg9PBhpzKAjgImlo6UgnLRXd4E/UhsGAieDjhm25ZgEEPVv' +
        '66CXbFAhc/geky1Uc1+KNoz46MOJAhdCigl14YfGEMPr1B8PTEAjgKmnp8UjoQTVg3MMmvkHAkiOpqr+WmtSabp9VRnzuOAkiPpqrAWnwQdbs+WSov1OAkiSrttBYszSjhzCdVuv+OAkjUsv' +
        'xDaw3Tqp/Ikcz0HpAkjUtwzEcy7UurEHrf12PtAkiSrutBWu6Rum7+sZx1JuAjgMoor9Ik0FDXuwnJl24qAieIljs7Bfu9/PkoZwOIkhAjgToo7CVq6LKo8waUmh8hAkiWrsEIdzFVYxFTBc' +
        '0zUjAkgTpoDFWxDUapCPnVvrHaAhb2gYn39RiZluMUjZtsBSAhb3gZu4/WmMnvNXlcsuCTAjfTnm7DVr8PTg7SmWbt9NAljWssAKd0GYcmEdAk4creAkhRpp6DWt+VV3wV+Wrd1ZAieFkit6' +
        'Lcu0D4aunrFBXaAifPmmu9Pk0BK2e5rxKFh4AkjUruyGayHUdpARwmzAXZAlkVuwvIczIUepAPziyxQbAllWvxuJe1KWgrDP2l14VdAmmYwzvMg6PckwMV8u8IinAnnb02vRlBVls2WfF7NW' +
        '07Aope36vXtJdv2BipOJdl/CAqrh7+qc3Qm5BOwyYbt0PEArul+Chh+YvBJe+7dn3/bKAswpAGflEg4IQrIFcy8UkgAsyq/JelIl/MRsGSf2CWnj',
        'JArJAkJAVJAOPCJQFGNGKJGLJHGVNMsWKrZJeYJTXEYZJgdGdcLYbJZcKWbGQZIJYLLZLSaFdcKjeGjfEhfGfdJifEkhEhhFcgLYgHdgLkiEmiEljEqmItpLtrKoqGioFgoHsuJxyGjuHTnE' +
        'aoMuvLuvKjsEhqGorHutKsqLvqLyqH2rF5qI5qM5qL5rU5tb',
        'AHoAIoAIoAInAJnAJmAJmAJlAJkAKkCKjFLjILiLLiMLiOMiPMiPMiQNiQNiQNiQOhPOhOOhNOhLPhKPhIPgHPgFPgEPgEPgDQfEQfJRfOSfVUecVdjWdoYcsZcuacubctbcrbcobclbcibc' +
        'ebdbadXadVaeTafTafUafWbfYbfbcfecffdfgdffegfegeegcdhbdiadjYdjYdkYdkYdkZdkYdkYdkXdkWdkWdkVckVckTckQbkNbkKbjJbjJbjJbjKbiKbiLciLchNchPcgScgVcgYcgadg' +
        'cdfedgfeghegjfglfglfhlghjghifhhfhhfhgfhffiefieeiefigfihfihfiigiigijgikghkghjghjghighhghgggfggeggcghaghZghYghXghYghZghbghdghfhgihgjhgkhglhglhglig' +
        'ligligligkigkifljfnjfojfqkgrkgslgtmgtmftmftnftnesoesoeroeqoeonennelmekmeildfldeldeldgmcimcmncppcsqcuqcwrcyscxscvsdsrdoqdjpdeodandWmdTleSleSleVlf' +
        'amefnelofqpftqfwqfwrfwrfuqfsqfppfmpejoehodgndgnegneineknfmnfoogrogtoguphuohtohsohsnhsnhsnhtnhunhunivniwnixniynizni0ni1ni2ni3nj4nj5nj6nj7nj8nj9nj' +
        '/nj/nj/nj/nj/nj/nj/nj/oj/oj/ok/ok/ok/ok',
      ),
      register(349.0,
        'IBYPVbUUVaXjq/22JBaRXcTUWcblo/99JBcWdbSUcgdgo/88JBeWcaRUbeehq811IBdUZZSUYbefx900IBcSXZSUWZefy7yyIBbRWZSUVZdgz7wwHBbQVaTUVbfgy3yyIBaQWaSUWaeiz0xx' +
        'IBaQWaSUXadiz1yyIBaQWaSUXbdiz1zzIBaQWZSUYbchz111IBaQWaSTYcciz122IBZPVaSTYbbiz122IBZPVaSTYbbiz211IBYOVaSTYbbiz200IBYOUaSTYbbi02zzIBYOUbSTYabj03yy' +
        'IBYNUbSTXabj03yyIBYNTbSTXZci03yyIBXNTbTTXZciz3yyIBXMTbSTXZciz3yyIBXMTbSTXZciz3yyIBXMSaSTXZciz3xxIBXMSaSTYZdi03xxIBXMSaSTYZdj03wwIBXMSaSTXYdj14xx' +
        'IBXMSaSTXYdj14xxIBXMSaSTYYcj13xxIBXMSaTUYYbj23xxIBWLRaTUYYbj22yyIBXLRZTUXYbj22yyICWLRZSUXZbj22zzICWLRZSUXZbk32zzICWLRZSUXZck32zzIBWLRZSUXZck33zz' +
        'IBWLRZSUXYck33zzIBWLSZSUXYck23zzIBWLRZSTXYbk23zzIBWLRZSTWYbl23zzJBVLRZSTWYbl2300ICVLRZSTWYbl3300JBVLRZSTWYbl2300JBVLRZSTXYbl2300JBVLRaSTXYbl24zz' +
        'JBVLRZSUXYbl24zzJBVLRZSUXYbl25zzJBVLRaTUXYal25zzJBVLRZSUWYam3500JCVLRaSTWZam3500JBULRZSTWZam3611JBVLRZSTWZam2722JBVLRZSTWZal1722JBVLRZSTWZal1722' +
        'JBVLRaSTWZal1600JBVLRZSTWZbk1600JBVLRZSTYbaj2844JBUKQZTTZcZj3911JCVKQZTUadYk3/44JBVKQZSUbbYk6/zzJCWKQYSVcbXk7/vvJCVKQXRWdZXk79wwJCUJPWQWcaXk6/11' +
        'JCUIOXRWcbXk5/yy',
        'AS/8CUcvEGUI6QvDAT+7BUexEFUJ7RuCAU//LZm5LHWQEh0JAWAIlguEWTjeT6HbAW+MrjxJZaolY/JaAW8NsjwJZbnmWAKYAW8OtiwJablnUBLXAW+PtiwKbblnTENbAWBQrixMddnoVHOd' +
        'AWCQpiyNeeooXIOeAWDRojyNeeppYJOeAWERmiyNfdopZJNeAWERljzOgdppaKQgAWESjjzOgepqbKThAWESjj0PifqrcLVjAWFTjj0PjgqrcMVlAWFTij0PkgqscMSmAWGUhk1QmirtdOSp' +
        'AWGUhk1QnjsueOQqAWGUil2RoktvfPRsAXGVkm2RoluvgQSsAXGVlm2RoluvgQSsAXGVmn3SpmvwgSTuAXHWmn3SpmwwgSTuAXHWno3SpnxwhTUvAXHWno4TpoxxiTUuAXHWmo4TopxxiTTt' +
        'AXHWnp4TppyyjUUuAXHWop4UppzziTUuAXGXrq5Uqp00jVVvAXHXrq5Upp10iVWvAXHXqq6Uqp11iWWwAXHXpq6Vqq11kXYyAXIWnq6Vqq01kWYyAXIWlq6Vrr12lXZzAXJWjq6Vsr11mWZz' +
        'AXJViq6Vts21mVa0AXJWjq6Wut41nVb1AXJVjq6Vus40mVb0AXJWiq6Vus40mWb1AXJVgp5Vur3zlWa0AXJVep5Vvr3zlWa1AXJVdp5Vwr3zmWa1AXJVcp5Vvq3zlVazAXJVbp5Vwr3zmWa0' +
        'AXJVbp5Vwq2zlVYyAXJVcp4Uvp2ylUXxAXJVcp4Uvp2ylUWxAXJVbo4Tup1xkTUwAXJVbo4Uup1ykUUxAXJUao3Ttp0xkUTvAXJUao3Ttp0xkUTvAXJUao3Utp1xkUUwAXJVap2Ttp1xkTUw' +
        'AXJVbp3Uup2ykVUxAXJVbp3Uuo1ylUSwAXJUdo3Vup0ynSSyAXIUeo3Vuq0ylTUyAXITgo4Xtp1zkSUzAXIUkq5Zsp22jLUxAXHVnq6apo23kDUxAXHUjq7aon13pATzAXIUgp8Zqm13r+T3' +
        'AXHVlr+atn35sCY4',
        'sVNoYKkbJfbIacHWdJVeJYfIcfFcfFcfFcfFdfEdfEdfEdfEefEefEefEegEegEfgEfgEfgEfgEfgEfgEggEggFggFggFggFghFhhGhhGhhGhgGhgHhgHigHigHigHigHigHigHigHigHjgH' +
        'jgHjgIjgIjgIigIihIihHihHhiHgiGfjFelEdmEfmEfmEgnF',
        'safqafpbfobfnbfmbelcekcejceicehcegdegdefdeededdeaeeYeeXeeWeeWeeWeeVfeVfeVfeWfeWfeXfeYfeZfeafebgfbgfcgfcgfcgfcgfcgfcgfcgfcgfcgfcgfcgfcgfcgfcgfdgf' +
        'dgfdgfdgfdgfdgfdgfdgfdgfdgfdgfdgfdgfdgfdgfdgfdgfegfegfegfegfegfegfegfegfeggeggeggeggeggeggeggeggeggeggeggeggfggfggfggfggfggfggfggfggfggfggfggfgg' +
        'fggfggfggfggfggfggfggfggfggfggfggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggggghgghghhghhghhghhghhghhghhghhghhghhghhghhgh' +
        'hghhghhghhghhghhghhghhghhghhghhghighighighighighighighighighighighighighighighighighighighighighighighighighighighighihhihhihhihhihhihhjhhjhhjhh' +
        'jhhjhhjhhjhhjhhjhhjhhjhhjhhjhhihhihhihhihhihhihhihhihhihhihhihhihhihhihhihhihhihhihhihhihhhhhhhhhhhhihhihgihgihgihgihgjhgjhfjhfjhfjhfjhfkhekhekh' +
        'ekhekhekhekhfkifkifkifkifkigkigkigligli',
      ),
    ],
    [ // i
      register(131.0,
        'DGJchgtvllklfhYTUVaejijcnv132/3s7//+/779////DFJnkkz7klmmfjWQUUdillgZsu126/xx3/+/6+//////DFL2llvyllnngiXPSUbhmmfZoty146wx9+222///////CGNimmtumkol' +
        'geXPOTbgjgacpu1w40mv1311///18///DFOcmksxpkmifZURPZZgecUgmqsw5vk0052179945//+EEOZmksyqkmheWPPRZbjfbThknqv6tnzx1vy48/7///5FCPamkt0pllidXPPQZbigbTf' +
        'kmqt6vlwzzxz5//68//5GCOboir4oljlfaTRNZZffdWelqqr2zos1yyv0//71//+FENephrylkkmdfTPKVYfkiZalqvry/yr224z56//////EFMcnhpwnhkicXROKYYeecUeippqz5pxz/w8' +
        '2//148/7GDOammvrpjgdcPMNRafjgXVjoslv/sv14y4///74///9ICOankttrihebRPMPecgfaPhiikr70p1z4y1///z+//6HDNamkutnhgdaQPLOdcgfYPghhks/0sy15v75//57//6HDMZ' +
        'mkqtriheaQPLNfcgfaPbefjq54tzz7zz69+u9///GELZkhpxphheaRPKKcbicbUXehho37wvy2vz3//+9+//GELYkhpwrigeaRNKLdckecUYeggo04xwy43z/9/75///HDMYkiqrrhfcbQNL' +
        'OfeggaSbggho74v22402//9w7//8IDMYliqqsieccPMLQcehgZScijgq87z19146///z6///JDObjkspoieadNLISYeffVbfkfjt34wy51y/+/1///94JDPdmlronifafOLHSYceeVbgmgjs' +
        '44vy6x4+//y9///8IDNajhqsthecdPMKNcdifbUYhiekv5z3z5x4/+/v8//7HDMYjhouqhgcbRPKKdcifeWVdfgjp14xy+017+/z7///HELYihpsrhgccRNJLgcifdVVedfjq32yx9wz6//3' +
        '////HDMYjhptrhfbdQNJLidiedVYecdir01xx601+//x5///IENYjjqqqheaePKJObdgdXRcjgcj020v4z0+///08+/4IEMZjirrpgebeQKKMbdhdYRdjgcjy42y326////13//7IDLZiirs' +
        'qhfbfRLKMfchdaRchgdju630370////99//7JDNZklsrmhfbeQJKMacgdWUekgkp140u8y1/+/639+/4IDLZjjqvnhgceSLKKgahbbSbfedho02w2004///0+///HEKYiio4migecUPKJYZi' +
        'caUUcfdglx4zv/v64//73++/HFLYiioxmhfccSNIJdbkcbUVdddgmy6y06289//z3///IEMYkjpwoifbdQMIMgdgbZSggedhn13z14x7///6////HEKZiho/oigedUSJJZbhebWVehfglw02' +
        'z840///7379/GGJZhho/nhfcbRRIJdcldcWTeedejuw60/14/+/1558/HFJZfioymheaaOQHNgfiddWcfeefivy7/677///378//IEJZhiqypgdaYLPJPbfgcaRpghdgkwt/6/38//+277//' +
        'IEJZhhpyogdaZNOIOeeicbRjfgehhsv5871/5//y7697HEKZhhp6niebaPRHMdejedYYeeeeeovz7403+/903/6/HFJZgio2mhebaPQHMdfkedXZffeefpu18628///w645/HFJZgio4mheb' +
        'aOPHNeejdcWbfeeefqu27518+//y855/HFJZgio7liecaPPHLcdidcZZfeeefsu39/067//16/6/GFKZgio/miecbRPHKddkdcXVdedegps258z85/8x6837HFKZgjo5miebaQOHMdejdcVZ' +
        'eddeftt545y+7/9z882/HEKZhip1phebaOMIOcfgcZPjfgegjvv/853+7/5v9596HEKZgio/nifcbROIOfekdcVbggfhivy87/z/7/+2+///GFKZiin8njfecUPJLdejebWXeidgiqw57716' +
        '9/+41/6/GFKZhio5oifcaSOINeejdbWXfedfgwt/56u54/+z5/6+GEKZhin7njgcbROIPffjecXYgfdghvv76922///v2/5+GFKZiho3nigdcVQJLbdjdZVTehcgksw56/y24//3y948GFKa' +
        'hhn4nifdcUOJLcekdZUTdgbgksx779024+/xx/46GFKZhhm5mhfcbTOJLdekcZTTbeaehvt+6/y93/+2x323GFKZigoxmifecVQJKZehbXVQdhbdiru36/z16//3yz22GFKZhhn7mhebbSQI' +
        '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',
        'AZNAZNAZNAaMAaMAbNAbNAcPAcQAcQAcRAcRCcQFdQJdSNdTPdTSdUTdUVdUVdUVdUVdUUdVTeVReVPeVMeUJeUGeWDeXBeYAdZAdaAeaDebOecbfcjfbmgbnganhalhajhahibfibficgjd' +
        'gjdgjegjegjeejebieZieXieWieWieWheYheZhecgdfgdhgdigckhcmhcohcqiduieyie0if3jg4ig5ih5hh4hg1ggxgfsgfmgehgefhedhfchfbhgchgchgehgfgggggggghggjggkhgnhh' +
        'phhqhhqhiqihpihoihnhhnihpihqihtihvihwiivhishhohhkhhfghbggZghYghYghZghbgidgifgihgiigihghfghcghZghWghVghVgiWgiYhiahidhiggijghmghpggqggqggpggohgmhg' +
        'khgjhghhgghgfhgehgfhhfhhghghhhhhhhhhhhhghhfhhehhdhichichibhibhichidgifgihgijgilgimghnghmghlghifggfgefgcffbffbfgbfgcegdfgfegfegfegfefdegcegaefZef' +
        'YefXegXdgYegZdgZehZehZehZehYehXehWehVehWehYehbeheehgdhhdhidhidhhdgfdgedgddgddfecffdfhdghdgidgidgjdgjdgjdgjdgjdgkdfkdfldfmdeoceqcescdvcdycd1cc3cc' +
        '5cc7cc9bc/bb/bb/aa/aa/Za/Za/YZ/XZ/XZ/XY',
      ),
      register(261.8,
        'CQXrrffQGYegpukVmr71//Ccau9mhHKebYnyeVno8xu/CebqsknHJfacipjZl0z3z/BdconjhILcZbfipfsxs0z2BWerplYGRacagjmtyu5r43BVfyrlZGUfbWgil82v2p22CVi8qjXGdgfV' +
        'imq68u0q25CWkvpgQGbedhnrw281211uCXkvqhPGcbdejry530xv3oBUfumuRIcgcfinr//8thtxBSdujmcKVhYRfjp6/7tovuBQd5ihUIZgXScks8/zuiw3ARgnjZQPYdVXZk0++zstumBQ' +
        'dodWRNegUbXhw/37sputBOawdXSNeiTZXgx//1wf23BOa5fTNOfePZXhn//4vh33BPbngSLQbbNhZjq/99uv02BNZnfTJPbcQnYhp/67sn0zCNVefVLIRaPRWar66ytqy7CNXjeTKIUaLWYh' +
        'r5y2rjw2CSZofTMMdTIacs4//ys1zpCQYshVKKgXNZbkv9u9tly9COWjgXPHTcNVZetzu8xru2CNYrgVOHaXLWXft6u9thx6CPZpgVJJdYRkXkx9w7uo6/CNZwhYSHYdOTXez4r9zqy7CMYt' +
        'gXTGWcOSXe35s0tn15CLXpgWQHWcNUYe41wyxnz1CKYtgWSHXbNRYd61yywp0yDIWlgWOHZbOPXawyx3zsruDJYsgXRGcaPTady0x0zq0zCJYsgXRHeYPUbdx0020pyuCJYthYNHgZQWZeyz' +
        'z31qxvDIYufYPHfYQWadu014ypuwDHXtgYPHfYQWbdu105ypvwDIXsiYRHgZQZcdx0y60pyxDIZoiXKHoZVaZm+3254q2zDIYplYLHrbUdZl1404zuz1DIYshZOGjdSfbft046xoy5DIYsgY' +
        'MHjaTfYiu156yq1yDIZqiXKIoaTbYlv9940o3+CHYvhZOIhaTkYdl93/7q2wDHYwfaPHfbSgZck/685xyyDGWwfaXHaaQgYZk4//1r7/DHYveZQHfaTiYco3+6zw1zDHZrfYLHqZVZXly6/5' +
        '8n2yDHZveYLIraWaXk1//9wnxzDHZxeZNIibWlXe08/90mxyDHZveZMIkaVcVf99/9xl0vDHZvfZMIoaUbWi48/75m0uCJasfVIKiXSYWiz//4zyx7CLbrgVIMgWQXXhy//3ur75CLasgVJO' +
        'gWQYYj2//3uq75CLbshVKMhVPaYk3//8ut88CLbrhTMPfSKXai2//8u79/CLashTPPiRIYai1//9tz4/CLasiTPOiRIZaj7//9u07/CLaqiTPPhRIaaj6//+sy3/CLariTPQgQIbaj3///uy' +
        '4/CLariTQQhPHcbk7//+u22/CMbshTSSgPGdaj///9s61/CMcuiTXRdPHhcl//77v/vsCLaliSJOZOOYcl4v69q7yvEMYdfPERUOWWdu3q5w2134',
        'ABqTfxMrm0XqvGrrqUnJnRA/nRs0Pro7cu8XynaZXNrPAMoT06bstJj4HZ+ycla/2PAUpSy8hqrLj8HWf8c2Y14NAVpNw9gnlHg5DOa8Z5Wu2DATpHx+fkhFd2/JU2T1QozzATrvzCjlhPhz' +
        '/JUBZ2Rn34AVws6KorAh47oUiezBJrR8AW1vFQuzHrFWv/Evo6UpDjAW0sHY02OtL20FK6j8WrBlAUuO/bsllGn1ISXCdHcy+ZAVvx/irijJkzIUUEtMi1GAAY6xSu2BVBbwFTJH2QswT8AZ' +
        '8zVzFIdJl2PcLQSfGW9yAVz+EUfnoWr2ScFPIe8QoyAUzqAUhoqbrtOU2J4Tm5QuAW4oFap0Hp/YhpMziBbwFiAX3uJeu4SyKSt0frj9iqP6AUuD0Jhgc7VTx0npexVoBBATxD3Ngid5WWy1' +
        'oxg6YrCjAV5wKaq7Px+Tmsc4WIZoKnAU3wHbx3Mu+FhmPjPETgBoAQv64KfhWyONorceShOlnrARwx8NljbUYW24iSX/cvClAT0sDTsrigqeVPE652OFDbASxy9PpogVhjCF4BnBh9LXARu5' +
        '4LjldLch8/v+iAexAGASv61LileKdk8A3+jCfv8GATv8zLkmgLgn9CD/lFiy/IATw/xLmnhLin8DLAoIi1BKAUx6yOsolRmtGLROwRrAHPAVy0xPwomRnvINWQySpAIPAVyywQypoToxKQaT' +
        '2VtEOQAWyzwR0rpUq0LSfW4YuJPWAWy0wS1spVr2MTgW7YwKRZAXyywU2tqXs3QTeX9ZyKRVAY1wza5x3h4YfglnR0NlyLAY2w4c816k7YjmqpW2Rn1PAY1x4b920h3HfioiSuHgsTAY2w3b' +
        '+4zh3KfgogSoEdoPAZ4x5fB88pCcpqsqbNh46TAY3x2cA70j6VhjooWSbrsTAX0yzX93vcx9YdkeOX8clSAXz5zV92vav9SbibMW5TkWAY0y1Z+5yfzKZemiYe/ezYAZ3u4d/73m7Ygkruqp' +
        'it2TAZ5u6fB/5q/clox0yxmw+YAZ4t4eA9zn6bhjwwzsbi0TAZ3s4d+8zm5XfisuuqYiyOAY4v5e+85p+YilkxmudnyOAY7x7h++LvGdn5g7n5htiGAY9y9i9AMyJgr9fIs/jxf+AX9x9h7/' +
        'LwHdo5ZGj+ftY3AX8w6e48JsCWizO4b4XcPgAY+x7f3BLxHZn5WGqBjgdgAZAx+i3GP2Leu/dQ1Ks1p8AY/x9i2GQ1Ket/cNxKryo4AY/v7g0DPzHap8WHrHosjrAY+t5ey/OwDWl4RDnAjj' +
        'aiAX9s5dw9NvASi1PEm9fgWgAY+u5ex/RwATk2PIuAhibHAaC68gDEg3Cls9FA5dxilHAcHCAkEIrDJy5KG8Wp4htYAcGA8h+GqCJr3A9hO00byb',
        'HAwHDhHGVHEWOHSZNRkTVwWU2XLqWQVVMfUNyaGrbOXcKedLtjMmiSIbSWce2oJinQPfIehQnlNajQVfMSdHRdLOYKWdOXdOZeQXeOXeOZeQhhFhiEchMghIljJehIafNWdMbfNkiKjkFejH' +
        'giFjiErlPvlJtlNsmO1mJ0kFzlEzlFzkF0lI2mU2jc2di2Wk',
        'AHkAIjAKjALjAMjAMjANiANiAOhAOhAOhAOgAOgDPgHPgLQfOQfRRfUSgWTgZUgbVgeVghWgkXgnXgqYgtZgwZgyZg0ag2ag3ah3ag1agwafqadkabfZZaZZVYZSXZTXaYXbeYbkaaqbYucW' +
        'ycV0cU0cVxcVrdVjdWddWZdWXdXWdXXdYaeZeeajganhbrhbticuicuicsicmhcdhdTgeNegIdiGcjHbkMckXekigktikzkk2lk1ljxliqlhilhckiWkiSijPhkPfkTflZflegkjhimihojg' +
        'njgkjghjgdjhaihYhiXgjWgjVfjUfjTejTejSeiTejTejTejRejPdiMciMbiObjQcjTcjVdjWeiXeiXeiXehXehYehYehZfhZfhZfgZfgYfgXegXfgXegXegXegXegXegXegZegbfgefgggg' +
        'hggiggihghhghhgghhfhhdhhchhbghcggeghghhjhhlhhmihligkigiifghfehedgecgebgeafeZfeXfeWefWefXefZffaffbffcgfegfghfjigligmigljgjifiifhiegieeieeieehefhe' +
        'gheghehheiifjifkifmigpjgrjgtjgujfujfvkfvkevkeuketkdrkdqkdrkesketkevkfykg1ki2kj3kk2jk0jk0jk0jk0jkzjkzjlzjlzjlzjlzjlyjlyjlzjlzjmzjm0jm0jm1km2jn3jn' +
        '5jm6jm8jm/im/hl/hl/gl/fl/ek/ek/dk/cl/cl',
      ),
      register(353.8,
        'DKcXVGOTNXezw5toCKbXRJPSUbgyfzm4CIhWUIRWXgrxxwtwDIsXXGRTljzw+329CKqXaGTWgl0z/13/CIlXTHTXofwy52wyCHeWPKUWcbj023prDGbTOIRVZZc416lrEGYSKHPWcXW9szfy' +
        'FGYSIGQVhVW9rxd/FGYSJFUWWVX74zhzEHfUJFYbcWp5/tq9EIhVKFYbdXm88sr3FIbSIFZZYVZ68yo1GIaSIEYZYUY+9xo1FJhUMDXdcXk/7rvnEJiTMEYbcXm+7runEJeSLEZabWd88stv' +
        'GIZQKDWWYVV96ypzIJYRJDYWaYR/10o/HJaRLDXWYVY/1tk+HIaQNDWWaVb/2tl3FIgRTDbZgXm/1qmuGIbQRDZZdWc/1un0HIZQPCWXaWV/ytj6JIYQMCXVjYS/y0k/IIZRMCWUcYU/xxl/' +
        'IIZQMDWVaWV/usm/IIZQLDWVaWV/vsk/IHaRLDXVbWT+xsk+HHaRLDWVaVW/xql2IHZRKDXWiWR81xj/IHZRJDXUeWS/yyk/IHYRJEYUiVQ840i/IHZRJEYTfWQ+31j/IGYRJEXUeWQ731k/' +
        'HGYRKEVSaUS+zwm6HGYSLEUSaVT/0vn/HGZSNDXUbVX/yuq3HGYSLEUTcXS/z1j/IGXTKEWVdVP623j/IGXTKEWVcVP/22i/HGXTKEWTcWP704k/HGXTKEVSaVQ+yxl/HGXULEWSZYW/vvp8' +
        'HGXUJEUUZYV/tvl9HFWUHGUVVWU/zyi9FGXVHHUZVYY98vi3GGXVHGWVXXW/zxp3GGXVJFXVYZY/uwq/HGXVJFWVYYU/uvq8HGWUIFVTXWR+zwn/GFWWHIUVUVT6+xg6GFWWHIUYVWU49yi7' +
        'GFWXHIVXVWV760i4GFXWHGXXYXT/0yn6HFXXIFXXZXT/z0r4GFXXIGXXYXU/zyq5HFXZHGXZYXT/yyn5IEXZHHZaYXT+w0r4JDYUGKfZVebru/q4KDaRGPTZVdZaz9uvFFeSGhLiuhovj2/x' +
        'CHkTIaSergihjtvw',
        'AX3iWryYkrwEkGmiAV3iSn4ScmrEfSipAS6fOh5QWllQdVQwAM6WvMe0Kt3icXKuAM2XxQj6B+BprmXyANtXyRi5x5pllkOqALpSvKYtlvjXVK7fALpSvHVqnuoPWF+dAOuX1KYrvwxNaGPj' +
        'AT1jFk0RMjqkWFSnARzgAbuJMdYgTBAlAMrYwMh2l0dskKExAKnVtKdwm1oteKI9AKmTrIXskynrVHE3AKmUqHWrjxmsXEF9AJmVpHYujwkobDHBAKoVoIbwmylpfGMGAKnUoHYtlylodGJI' +
        'AKoUpIVrmyoleEHDAMqYtNavv73sqOVDALpXtKYrs5xooNTPAJmTnCQghsddY32dAIkSj/QefrZaY22dAIkRh+OcfraZX11cAKnUjCQeiufXZ43hAMrZqLaov65t2IUyANsarMcox+2t0PU/' +
        'AMrYpJakr7wsvMN9ALqXoIYio4tltJIAALqXpIXjo3smsHIFAKpVpHUjl0rln/EBALsXuLYrt72pyHOAANubzQdx1C807TVHAPyf6Xj87NRCKcqdAQzh9ao/BSUIRjuiAPxf7Yk77NTDQcuh' +
        'AMsZxNYrr9w0sKD+AKpVrHTkk1rljB+2AInSoDOedvkfZ21uAKpVrGRhhwkpa2yvANve1Sf1vGN5KRk7APyi6Xl82MPALamDAPxh5Wj61LL+IZlNANve0RdzvED7/SesAKqZuJRki1p/o66t' +
        'AKqYtIPhgvjUj1zyAOwh5VgzxKPJaeqvAR0o+dn84QSPWi4yAPxl7Yi20ONHYj1vAKqavKNhereTiu7zAJoWrHJfapiYfs60ALqZuJNibqmSis4/APyk8ZjB8WdKfi16AR0pAemC9UYKVh34' +
        'AQzm9bj/5PVGLbz4ANuh1SYtp5whzDQMAKrdwMQkfvndo0BBAJpbuJLhbqjWht89AJpcuJKhZqjbct8+AKqhuLKfXskxWw7BANtoxPOZYvk+Q0x9AW8EFcU6jJJD6qe+AaEJGmT1nLGD3nY4' +
        'AiMUL0XseUM/9mkX',
        'IMxLOouPc3VL3dI1aPqVNhRMbOTWQSiUPxfUwjUohJpiLzoU0oRsoRjlIekRkkIpnMwqWpqKinJdlUemPgkMgjLhkKhlKdjSciUWgVXgXafYgfKigHjhFefQXdWXdWZcXeeQjgFfeOVYRSWK' +
        'baTidGheIccUSXMSWKWXReaNfbLfbMdbOabTSWXIQiIEhIAl',
        'ASbATaATZAUZLUYVUYeVYmVYtWYyXY2YY5ZY6aY7aY7bY7cY7cX6cX4cX3cW1cWzbWwbWtaWqZWoZWlYWjXXhXYgWZeWacVbbVcYVdWVeVVeWWeXWeaXeeYeiZenaercduddwfdygdyhdxhd' +
        'widuidsidqheohenhfnhgohgpigrjgukgxlgzlg0mg0mf0mf0mfzmeymevmfslfplgnlglkhjkhhjigjiejjejjfjjgjjijikkilkimkiolhplhrmhumhvmgvngungtngrngpnhnnhlmhkmi' +
        'iligliekjdkjdkjdkjdkjekjekiekifjifjigjigjigjigjigjigjigjigjihjiijiijiijihjigjifjiejidiidiidiiciiciibiiZhiXhiWhiWgiWgiXgiXghXghYghYghaghcgheghfgh' +
        'gghhghhgghggiggjggjggkhgjhgjhghhhggheghcfhafhYehXehXehXehXehXehYehYegZegZegaegbegcehefhgfghggiggjggjggjgghggffgdefadfXceVbeTaeSaeRadSadTadVbdYbd' +
        'bcdedefeeheeiffiffiffiffhffhfffffeefcdfZcfWbeUbeSadSadSadRacSacSacTacUacWbcYbcabdccdeceecefdefdefdefdefdefdefdefdeedeeddddddddccdbcdaccZbcXbcVab' +
        'SabPZbKYaGXaBWZAUZASZAQZAOZAMZAKaAGZACZ',
      ),
    ],
    [ // o
      register(129.0,
        'CMNKLVacgmnv4//4z5v1viq07///////238z8///////DHOIJRXaklox/234z6y195o668/5734/3v637///////EIOIJQTXekl080wvwzxxxww/68/55854+/66////////DKNIJPQYdhkv' +
        '9vutuumuqkp+95/98247vv389///////EJNHJMRdfmhn2qrosojlmd1/46556155tz27////////FHLHJLXZfjiosnnprjkunf0y583/427z3+3/////////GFMHKLTYfiioummopjhlki0y' +
        '4+692451w11/////////HFNGKKZagklm3mqopkeije0338///33/t237////////GHMGLLRegljn6puqvndnkfr0y1533zy1t420////////GHLGMKiZhiiktmlmngbleauty415y07w1/0/' +
        '+///////IFMGNJVXfhintljlrZaebZpmotuwptym406/6///////JFMGOIUXehinrljluZbeaaqmpsxxrvxo45//6///////JFMFQJUYehiorlklsZYcaYslpsvwotzp779/+///////IHOE' +
        'NJWeeijm6nnkpgVdWTjsmustspuyp549/3//////HLOENJMfdhjozqsknjXeXUbsjpsv1ntuq034////////IKOENIPeeiinznqlpjWeVRgtkqqrrmrvo404////////IJOENIdffiim7mlk' +
        'niVeXUppn0utpqwuoz18////////KHPENITaeihntkkijbUcaXukosorgoti0t2/////////KHPEMIggejhm1mljiiTgYYqrq0npjnukq20+/7//////JIOEMIagdihm6onkmiUhXWoso4oo' +
        'kmxmo4x5/9//////JIOEMJZhdihm3ooknhTkYYsup6qrmo2qw/89////////JJODNIdgfiin9nnkmiViabqus3uvpt1rv4//////////JJODMIWfehhn2nokngSiZVuup1rsoozrp9y/////' +
        '////JJPELIVebggmxnojmgSgWSotmyrtomuun3y5////////IKODMJRfdhgoxnplmfUiWSxwnyrvqqwws91/////////JKPDLJQebggmsnpkkfTgVRkxlspvrnttvy27//6/////JKODLIRf' +
        'dihnwmojkfThWStvnuqxpouts43//+//////JJOELIceehhn5nnijhUeYXptqyz0sw8xs86//9//////IJPELIYdcghm1nmiigSeXUoqnvuwopzsr05+/7//////JJPEKJadchhm0nnjkgTe' +
        'YZqupxzxprywt34++///////IJPEJJRcbggnupplliVgXUuxorxxrnost05677//////HJPEJKSdcginvqrlljVhXVu3ouzzsoqt36/91///////HJPFIJTecgimyookjjThYYvzowtxqmnr' +
        '4/9/////////IKPFIJPdafhlsopkjiVfYWo1ptnqngjp4//09///////IKPFJITfcfgkvmnighSeWYsvroppjfjv9/38////////KIQEJHcgehim6poihgUcVdqwtoqqjhsu9/7/////////' +
        'JIPEJHjfgjjn/qmiidYeXovzyuvuosz4//6+////////JIPFJIcggjkn5qojiiVgXhuyxxywpouw5/7/////////IJOEKIShdgilupojhiVjZYsvqtwwqmoo1/+86///////JIPEKIhgehjn' +
        '2qnigfXdXZtusu0wqpxp1//+7///////IJOEKJPfafhmspqlhiXmcXuyqr0yuppsv4+/5///////HINEKJXfdhio3rnjgiZjaduwuu7zst1t099/////////JIOEKJafehiq8oljfbcgYmsw' +
        'rq7zsx6w417/+///////IHOEKJaifjjq+uolhlciYgw1xp/6xx3w8z42+///////HIOFKJWjeijnzsolikbldfwzqr55vtzw6339////////HINFKJXhdhjnxsolhlalbhv1rq69xvzv5759' +
        '////////GINEKKRichipxsqnhlarej01om08xtwu4120////////HIOFJJXgdhknyqokgjbjcdwzrr76xw1w+0/z////////HIOFJJZgcgimxqnifjZjZbu1pq8+yw0y915z////////JIOE' +
        'JIVddiio3nmhfadeUnttmq/xtw1w362/////////JHQFJIRffihpzolhdacfVqtvos/0w0/y878/////////IIQEKIYeafgmxokhceWcVaotjl62ttzu0y16////////HJOEKJPhbghlrpnl' +
        'ficlacv1sp5+2x3x/+/7////////JIPFJIWecgho1oliddceUnw5ss/65664857/8///////JHPFJHXdehjq2plieagfVquwov/3z544864/////////KHQFKIOcfhhm0mlieXedSmupmy/4' +
        'x1x+9///////////KHPFJIQfehgmwmlhcXcdTmvulq/402/4////////////KHPFJISefgioznlgeZedRowvqy/7133+////////////KHPFJJRdfgjn0nmjhafeTqzys3//52+89/4/////' +
        '////JGPFJJUfghjqzpnkgchlYszzs7//8/786+156///////JHQFIIWhgiipyrnkfhgnauwyt1/+69/69/6/////////JHPFJIRdgijn1olhfafeUnwtp1/83/1+5/8/////////JGOGKIOa' +
        'ehim4plfmYibW0ztw//516x27888////////JHJGLJQZejnusmleeeeXlyup27zwywu2584////////6',
        'AuRl8WuHhBj+rJt1tQvTa4MzMKtBd3apFec4QsioLk2AAwTl9axHnFrGlOwU3cPOe9gCaHuBa+bfKc6Ug1bvImt/AyUnBd0OuPzOlU3U4XxMgEUHBbAd7b5X/NbINzepHTKXA0WqDf1SxS3V' +
        'jd+a4f6UmIQG6g7X6a1U5Ge7LZrhMTReA1ZtGl3c5c+eZvSrJ5Gf9aU4f/tGkIj4TqXZGqxboVueA2dxLqGqGuInf5f9fJcKfmUzU1Q6VnLxNkdQIc5enSxrA2dzNsJtKyNsi+kDlPkFjxW5' +
        'V1Z4XvP0JlKXee/mjHwvA2cyLrArGtKrm/jBlNiAfy4zJlbkJmCmFc+McjRzdA0nA3awIp4oCoGqo9g9fJc7WsxDAbIb3d1O6JsETNV1cxO/A3cwKqBrItKsk9jBjPeEbucBgGfOn/qEtGxD' +
        'WuRu1uIzA1exMrJtOxQum+nGlUhMszfDiHoQqFnFeFJEdpAn4oD/A1fxLrItPxRvl+nGkUiNsyeCgGoPoDkBdAPIZL8m/Z/0A1fyLsIvPyTzpDrKpZpQu8cIkLtTvLrKlGiFnJt+LMR1A3ez' +
        'Ku/vNvU0tIuLsbxMsEUHlEtOzNqNoCm8oJh7VBazA4d0Ku9uMuV1SMvNsd3LxMVGoFvR8RsPv8rDSKi+qJn2A5f2Nx+xQza8VS4U2l/W5TeWyP6eKe9g+Y7TSpwKqMyUA5h5R0B3W5fAFW9c' +
        '+uDh9Vnk6TDhTk/0AW+TMs/Mvf4fA5j6U2a8a/iDAZBh+4EvDZzwI5aPc3o78CIP80BBvsmVA5i6T1W4W6e/AV8b8s/h7Quj7vJhKc+pzT5R5tGC9W2cA6i7T3J1W6fCSX+e/rCh/Sxh+pMo' +
        'NiCr4h9X+3PNAgCjA7i7T4H3W8gEaaBgDvHmDW1kDrRtSnHy/kCcN5RCGqRvA7h6S3G1V6eBXW/dAsDi/Syh+nLpMhDp7g+ZMqGFsiypA7h6Q2FyU4d/ZU8b+pBe9Qtc6cFjJd7l5Z7SPvDQ' +
        'va0kA7g7P3FwT3e/cW9c+qEe+Trd8cEkMh9qAXAUT6GSsa1hA7h7Q3GxU5fAeY/e/tIfBWuf/hEoPlDvGgFZW8IaBoziA7h8Q4GxV5gBfaAfAvKgEZvfDhErSpJxLkIfT7MnMnEpA7h8R4F0' +
        'V6gCeaAhAuHkCWziCiBrRoHwMkGhM3GsKlDqA8h9S5F3W8gDdaBiBwFpEU8mEoDyUrIzMpHoN2/xFhM1A8h9S5G2X8hDeaBiBxEpET7lFoFzVtKyMpIrW1IxCiOzA8h9S6K1X8gDhbChBwHn' +
        'ET6kElEyVtJvLlKsatNr/lLsA8h+S6L0W7gChbBhBwJlCT1jDiCvUtJrIgLsTkVtFdDlA9g+S7KzV6gCga+h/vJjBTxiBiBrRpFnDeMqRidf4nBrA8g+Q6HxS4d+dW6d8sFc9Mpd7g/jJg5T' +
        'xVLjEwFVn67iA8g+Q5GvS3d+dX7d8sFZ9Koa8kAiHf2PqPOi3ADeoG2ZA8h/R6G0V6gBfaAiAxGlBNylCqEoNi0RwPUj29AbqQ2kA8iAU7L8a+kGkfFnF5JuLVBvS6Z7cvCpQ9udh9xZbzZB' +
        'A8i+T6M9Y9hElcAj/2BqER6pLxS0RnFVrAIjvA8b6qICA8h9R5J5V6eAhY9f8x7j/N0gAlFoGa7PxaKk89EWqZ+YA9h+R6L3Y7iDlbCjCyDnFU5mFoKwTtIqAqR9GLD57aDzA9i/S7M2Z8jD' +
        'ldDkDzDpIU7nGpN0VuKtCpR8Im8i9iO2A9h+S7N0Y8jDlcCkCxEmGVziDiGvQrJsAjM0Nj5U9hNyA8h9S6M4X8hDja+g8u+kBO0g/ZCrJjFk+jIrBc5U7eHsA7g7S5V5V8eCnY7d3r4i8Gzg' +
        '+VApGf/Z9fGd0TrW1c9fA7g6R4R5U6dAfY7c3p1e9Dxb4TumDa6X6dCdCVgozO3YA8f7Q4E2T4c/aW6b4n2d8DtUzOmfAY2X4eAc7dsqkJ4dA9f7Q5F0T4dAbX6d5m5e9EtSzNjeAY2Z6gCc' +
        '7ZwklQ5hA9f8Q5GzT4d/cX7d5m6e+DsQzNheAZ2a5eAc9V9bnX1dA9f8R6F1U6eAeZ9e7p9gBIzY4PnkEd7d/fAcBTEftdepA8g9S6K4W7gChb/g8v+kBK3h+RrtJh/hFfEcEYJoBjWUA8h9' +
        'S7c9Z+iFqdAi7x/oCO5qFXGzQqQnPsPeIfOmM0iGA7h8R6c8Z+iFqc/i7xBqDV7qHdE1TuQrR0awePSdFuP/A8h9S7T5a/kFneCkByFrJV9pKg93XvQuRydygLKk/nS6A9g9S7O4Z+jDmeCl' +
        'DwEpHT7kIey1TqLsQvgtrV1nBgYsA9h9S7Y8Z/jFoeBkAvBoFT7oHd63SrLpPtdwtW4tRH8nA7h8R5b8Y+hFra+h4r/l+R4pCUKxOqRaGmTsUD0KANAmA6h7Q4Z9Z9gFoZ/g1r+n+S7sFVS1' +
        'Tsei3pYrV7OH7JWIA5h6Q4a8Y8gFma+g1t9n/R5qEVP1StbkHwivbOtElWHzA6h7Q5b8Y9hFoa+g0s8n9R8sDTO0RqZjNzXoTfxLudM2A6h7Q5Z7X9gElX8exp7l7N7q/SPzQpee7qIsOTrM' +
        'sgTyA6g6Q5X6U6eCiW5cxn6j6J0n/TR1LlgKvXClFbfHkfDsA6g6R5Y8V7eDmZ8f1q+m9O2qGfWAh+g+jL0e2XFjRixxA6h6R4W9Z8fDoa9g0q+n8U9sIdV8dvl4oZ+g6j5kXbRwA3h4OzQ4' +
        'X4c+iU5gkl9ozUBgAeLnCgCW+dCc+jpX8cVmAzf0KrDvOuQyhCh1ivZu0fTg6uLi9h7VCb8O5PlY+hOi',
        'UAuNMlJOWPSTfRWrSQoTSdVTTVKoXT2aJ2cJzdLYfUMfJThNiiSulKjlMdkGcjKdjKdkJZkQXjNTjMYiNdhPdhLegNYeNWeJXfLShLdiPjkPmiOjiMaiMfiNUgHicPseLmbMfbJbbKZZNfbJ' +
        'fdHtgMufMegLbcSpeKygQ2gR1hP1gN2fMydOycO2eV2Zi2Xq',
        'SNSROTQQUPRUNSULTUKUUJUUJVUKVULWVNWVPWWRWWVXWZXWeXWjXXmXYpXYqXYrXYrYYpYZnYZlYZiYZfZZcZZZZYWZYUZZTaZUaaZaagaboacvbczbd0cd1cd1dd2dd2dd2ed2ed2ee1fe' +
        'yfetffnfggfgYfhSgiPgiNgiMgiMhiOgiQiiThjWijZijdijiiiniisjiujhukiskipkilkiikhgjhejgdjhdjhdjhdjhdjhcigbifbifcifdigdjgcjgcjhdjiejidjjbjkYjkVjlUjlVjk' +
        'WjkXjkXjkVikTjkTikTikWijYijahichidhidiidijdikdhkdhjdhidhhehheghdghbghZgiYfhXfhXfhWfhWfgWfgXfgXfgXggWghUghShhShhThhVhiZhidijhijjjjjjiijihjhhjhkig' +
        'mhgnhfnhflhfihffifcifaigaigciheihfiheigbhfXhfUgfTgeVgeYfecfehfeleeofepferfesfereeoeemedjedhdcfdcfdcedbedbddcbdcZdcXdcXdcZdbccbdcbedcfdcedceedeec' +
        'fedhfdlfepgftggvggwggvggtggqgfmgfiggeggbghYfgYfgafggeflegnfgofgpgfqgftggygh2hi4hj5hj3hj2hj1hi1hi0hi0hi0hi0hi1gi1gi2gh2gh1gh1fg0fgzffyffxfexfexfe' +
        'xeeyef0ef2eg5eg7dg+dh/dh/dh/dh/ch/cg/cg',
      ),
      register(264.4,
        'KICNjl0kZTTqrbmks0t//+KEERjm0lcUS1kimk//y//8LDEUml7kdVS5iimj/+78/9LCFWmlzliVX+eiko/2///+LCGWnmvjpXa7Zikq/z//73KCGanruilac7Wijn6z/87/JCHYmwuiiYd3' +
        'Wikv52/944JCHXl2uiiYd1Vgis35/721JCHUk5rieXhzWlk13975z3ICHRh9ugXWpmckk/1/10zsKCIPd0wgXak0Wmm////00yLBIOf4vhWeh5Vjm/9/+vwyMBIPi7ugXdd2Xfi/3/7zzwMC' +
        'HNg+seVdrqXjx5//50z1LCIMe1whZnfdhrv3//30vwLBIOdxygZeWefpty//4zwsLBJNdwxhefWhgqt1//02x4MBINduwhfhYjfuu///8381MBJNdvwiejZmevu6//0z05NBJOevwicjanev' +
        'u5//3v05NBJMctvjbiXjhuv4//6649NBJMdtvkbhWjfstx//12y7NBKMcrvlbiWigstw//41z2MBKMapvldhWgftsy//0407MBLMcpwifiXgdvy5//2779NBLJgpsgflXgapx0//z148NCKI' +
        'lmqffmZiZmy0//0155NCKHhpqgfiXcary0/8y633NCJIdusfYhYaXq/z//vz1xNCKHfosgZnaaYi5w/9x8x3MCKJfotgfmeaad/6//z/4/MBLKcpshfkdcae64//187+NBLKcovgeggxUjx2' +
        '//5647NBLLZlwghcjxVj80//45y3OBKKapvfgej4Wgxw//4zxuOBKJcnsdfdi0Yjvw//22xyOBLIansdhaiuXp5y//1304NBLIZmufeXiqXh9w/9yxvpNBLJakvfhahsXi7w/+0503NBKMbo' +
        'ufgffzXkqx//312yNBKOaougdfd1cioz//163vNBLLalugfagrZk/4/+z514NBLKcmugebfsYj/1/8x64+NBLKamuifcfsZj/4/9x63/OBLMaoxgffeuXky1//z140NBLMbmyhfegsXk+7//' +
        'v673NBKNbmzffcfsXi/7/+x15yNBKNbm0ggdfsWi/9//w34yNBKLcm1ifciuTf84//w250NBKJfnyiafhqTd/0//u723NCKIilxggffrTe75//y7/vNCKIglxfhfgnUf66//x7/wMBKKgmxh' +
        'bckgUd927/v97zMBKLhlvhZcmZXc926/v/5wMBKLilthYenYXc/27/z/3sMBLQfoteWanTZd897/y9wsMBKRgpvdWaoTZc5+7/w/ysNBKSgsvbWZpTYb3/88w+wrNBKSgsuaWZqSYb3/7+z/' +
        'xqOBKSfurZXVrQZdw996y5tqPBKRetpZXTsRZfv/94v0qmQBLTdspaYTvSZfx//5w0qnPBLUcqnaYUuRch5/+61ztmOBNUamkZWZwRfk/5/43uti',
        'AeguBKhIOquqylx8rfrQdBAiiwFOdOSty27vEJrlvm8ZAijyIRPSTw0JA6MPvD0uJiAgizIOBPQuxN+5LLrH5uRpAddvBE1EbdcDcal9Bct9f2Aabu++u8cVRBONZP88twRxAabxA9v9dXRH' +
        'QQcT/C1+Z0Abc0EAzAfbVMUWiYGK+Li6Adf6LG3FpcWKVXjYGOHWqNAhlBYFHd6CHGHVaY98LgyZAhlAY6Ic3B9FBXcu70Km5YAgg8Tv+SrvoV0pzZbAt6LZAfe6QU4NmlickioYQ8gxAPAh' +
        'h+XO6QmooQinrbXSpzJRAmpGlFQuHnyNfrzghSt8WKAptLqBc3Up2Sj6D1pwKk3fAosJn6azThxNb09vkgAaxgAmpFj1WsJYp/Or0qLU/MurAjlBbtOh7IXs4AW+zxPU3XAij+XoJb0+Nhw2' +
        'K4jjCLj3AjlAavPf6IXq4ViKkvHLnEAloEf4XqEVk7Qjyc2P1JlNAnrHj+eyMctFZt9m6gAWxbAnsHj/f1QevHav/r0kFb4nAmrHh5YwKZp/OZ5GsYw2otAlpGeqRp+Pe1B+b9wFgsKhAlpG' +
        'clOm4KXy8ySy70Xi66AosKkqTrBQc2BLdE4WuKd4AszTw6rEe5Dl1/Z4rQqHa3AszTv8qDf4Cj0yV5tMpGb5AouNl3e1PPpKPicC+ZvGh0AmrIf1YvEOhFNcYD7Wq8ZlAloFc1Vt+OLCNbT/' +
        '5Qk2PfAklBZ0Tp1LD7KZN41IdpIMAjj/VrMiqB1sC2zjnkBUo4Aii/UlLgo+yo+0wgUg+QjxAklCZuRmxK90Gm1mRmIbtEAmpGg6azDYSJWo2QKi+WnEAnqIi9e4JebSj1/mXvOe5DAklCZy' +
        'RqtJ3lJ8/wa0Wk+GAii8TsJipCwuAyzjTYpyOmAkkAXzPpxO/3EbwiYKYm+WAmoGe5XzAZRFZmvTCb/LvHAnpHf6a0AaRGYm/TBd9KsNAmnFc2Vv4SH7OUG70EmsHXAmmDb0Rs3QE4KUJ7tB' +
        'jsJYAmnCbzOr4PE4KTQ7rAisKXAnnAczOr6RF5MUf8rAkuJWAoqCg3TwGVNJSexI6N17qiAqsFl3W0MaWWXlzODcCH4sAqsGlzTyLXSTThjKAT8D9mAprFjxQwGVOSNbhC8L09agAqsGk0Uz' +
        'JXTYQgtG+X7ErpAruIn4Z5RcjdXo6QHnISy9AswLq7f+Xitieu+XSrUg7HAtyNr+kCYo1ml0YdbNcoEbAtzQtAnEas5pq6bjgPgvLiAt0SuAqEbv7qs7djiPh1PkAt0TtAsDbu8or5ZniLf2' +
        'OkAsyUsBu/Zq+knzUuiGc1JkArwRpCs6Uj7fgpMre9Qt/bAptNk/ozMa0XWfBhPvAdvKAmpIe6gqDPuMJX5SBkrIf6AjkEYzZg4Dq6+8wZ/Qb3MY',
        'IAXIAPIAKIALIAMIAIIDFMEKTFInJFdRIUXFMXJZWJpVErWGmYEebJYeEWfEffJlfEmgEjgGcgHXhEWiEljIyeKoeHehJeiIcjIbkGTlFVjEclIojEihKVhETgGhiJkhFijHakFejIfiKihI' +
        'nhEogEjgHjgHoeErbFsaF2ZG4ZE4YE4YI4ZM4aI4aH4aQ4VX',
        'AIiAIiAIjAIiAIiAIiAIiAJhAJhAJhAJgAJgAJfAJfAJfAJfAJfAKfAKfAKfCLfELfFLfGMfHMfIMfJNfKNfMNfNNgPOgROgTOgZPgfPgkQgnRfmRfjTgfUgcWgaXgYYgWZgUagRagQagOag' +
        'MagMZhOZhTZhYZgeZgjZgmZfpZfrZfsZgsZgqZgoagnagmaflbflbfjcfgcfedfceeaeeZfeYfeWfeVfeVfeVgeXgeagecgffgfhgfigfjgflgfmgfmgfmgfmgfmgfmgflgfjgfhgffgfdgf' +
        'cgfbgfagfZhfXhgWhgVhgVhgWihYihcihhiiliiphitgiwgjyfjxfjvfjrfjnfjjgiggiegheghehgehgehgdhgdigdigdihcihcihcihbjgajgZjgXjgVjgTjgSjgSjgTigVigXjgYjgajh' +
        'cjhfjhijiljioiipiiphhmhhihhdhhZhgXhgUhfThfSgeRgeTgeWgeahfdhfhhgihgkhgkhgkhgjhgjhgjigiiggigdjfbjfajfbjfcifdifeifeifeiffhffhffhffhfghfhhgjhgkhhmhi' +
        'mhinhiogipgiogjngjlgjkgjjgjigjigjigiigijgilgimfinfioeipeiqdirdischschschschtchwchzci1ci2bi3bi4bi4bi5bj5bj6bj6bj7bj8bj9bk+bk/bk/bl/bl/bl/bl/bl/cl' +
        '/cm/cm/cm/cm/cm/cl/cl/bl/bl/bl/al/ak/Zk',
      ),
      register(354.2,
        'NATnkfeeuZl/z/01MARhncTtvfb/y/quLAUfrZWzqfb3/7ukOATfrZUvpfa0/+yjOATgsZTvoeb5/8vlOAPftYRuzbb/08mrNBOgvZQvtba636lqNBOgrZQvtbZ039loNBOeoZQxqZa6y6lq' +
        'OARenYQxhbe1/ywmOATfnbRuibfr/z2rOARfnbQtlbfv/z4rOAQeoaPvladz/x1sOARenaPvlaey/y3qOARfpbQtqbdt/10oPAPdnXPxqZc55xwuPASeoaQvnad8/yzuPATeoaQumZd4/y40' +
        'PASdoaQtlZd6/x3uPAQcqXQwvYc720x4PAQcpXPywXc73zv7OAScmYPxmXd+/uyzPAVepcQxmXe6+uzzPAVepcQvpYc2/vzvOAZgpbRwkXd8/v21OAWfqdQ2wXe3/z69OAVepcP3qXd4/x7z' +
        'OATdobO3pXb27u3uOAUdnbO2qXc49u5sOAScoaOzsWa28u1vOBSdoaO0qWa38tzzNBTdoZNzpWZ3+sypNAUdpbPzpUZ3/v1pNBTcpZOyoWY6/qxoMBTcoYNtoVc5/lyhMBScpXMmrVe58iug' +
        'NBRbpXLmwVe69ivhNBRbpXMmwUg68lvlMBQbpVLo1Te/7jsfLBParTKpySg/4jokLBOasTKnwSf/5klgMBParVKmuTe//noeMBParWKmwUf//qqhMBPaqVLlxUe+/puhMBMZxTKp3Tb/6opo' +
        'MBNZvTKmySZ/8oopMBQbsVKomSa+/rrpMBRbtXLpqUc//wspLBUcqWLqlTc9/tsqMBPavWLrqSa79rquMBOa6TJpyTZ77mqrLBPawTKrtTb86mrsMBSboWMriTd/+xttMBVcmWNsgTe/8rot' +
        'MBRbnWNqhSc/9stnNBPboWNuiVc88v0kNBPboWOxhVd/6w0gMBPapWPvhXc+6w8dNBPZpWQsjbc/90/cMBNYmWUukkb1//2dLBPWkanneod4/zskKBPYeaVYQfix/xttGCLYsUThgh6u/62r' +
        'CEOVmdhfYrqq//9w',
        'AQoXvV0eC6I9qPi0ARmYuZvbI8L8iej9ASnaBexueJR7ijqNASmXAatraHO1ldoIAQkS3UniO9BmfKejARoVzbwlQGPGmoqSATsazj6xdVgJ318ZAUuc1o/2fboMB8FfAUtb4m+2carpB5Kh' +
        'ARmS7bt0WPdR/mQHANcH0OatCy0N96MVALZDxKXrAx0LE7GXAMaDxLZuD05OJBFcAMZDxLYuD05NI/DcAMZCxMYrFz3Kz14WAOdI4Uk2SFRPfghMAObG1Qf0M/GQSLPxANZEyNcyI8CJLHJ2' +
        'ANaFzQe0JAFKZIO9AQeK5Yp7SMYRpsl5ARfM9btAeQcWqspSAQdK6Zp9aNaUmqoPANZEzRexIAG1VIJrALWAuMZtD5BzPEFoAJS8rJSn/u2lG47eAJR8qISl/v2iB12YALU+tMYmF4ArNBE7' +
        'AMWAwOclH+FwVHK+AMXBxPelIAHxZKNAANXCyQgmKCKydORBANYDzRiqNFN2iTVDANYD0SjsOEN4kUWDAMWByQfqK/IufNQ/AMXBzRhpMCItiSRGANZD1UjlSGMtrTWKANYBzShgPDJlnKzA' +
        'ANYBzShgMBFklGv8ANYCzThfJBEjlBs6AOaG2XnjIJMltIzAAQeL8evsNWXG+fLUAPdJ7ctrIUVA6cGRAOaF1Wmk8JK1qAz5ANZDyTjf6EG2k8u1AObG0Xni/ILMsAz3AQeK2dvrTSaJ3eCP' +
        'AQfL7fxvYVd/6hFYANbG4YnmRGLwwEy+AKX/yPcaI36EdyQfAKX/yPbZF14ChyTjAMaD0ThdI58lgyXoAQfLggwtgYiWHnQjAQhOKjzvUdlYMsXkANcF8WgcI44An1jnAKZB5QaXE024nzih' +
        'AKZB7PZWF130iyieANdIFUfaN/++v/1kAOfLJYjaRDA+zF8oAPhONamXSGC81J8sAQmUXgsbZNKC9T+1ATtcmp1tnWZSPjGiAVzhktw1vzjiWtJmAU0kWdiyvxtkytK5APznRSVvrtydonFK' +
        'AIzrOOUDlphPhgGL',
        'JbUKZQZWLdVHZWMTWJQWFOXEQYGfZHlcEkeEieEkfEhhGdfIghFhjEfjGaiLZgMehHikEikEpmGlkEjjEhiEiiEgiFhhFgfFjhEffHheGgfGggGhgFcdMabPdbMgdGgeGfeIYbRccNjfHmgF' +
        'niGfhJXeQacPkgEpjIjiEggGfeHdcJaaMXXMcTOoMOwCRoAY',
        'AcaAcaAcbFcbKcbObbSbbWabYabbabcacdacdZccZcbacaacZacXadWadVadTadSadRaeQaeQaePaePaeOaeObeObePbePbeQbeTbeXbebbeecehceidekedledlfdlfdlfdkfdjfeifeife' +
        'ifeifeifejfekfekgekgejgehgeegfdgfcgfdgfehefheghegheghehiehiehiehiegiegiefieeiecieaifZifZhfZhfZhfZhfZhfahfchfeiffiegjehjehjehjehjeijeijekkemkeoke' +
        'pkepkeokenkeljejjejjfjjfjifjifiifhifhighighigiigiigiighighigghgghgghhghhghhghhghhghhgghhghjghjhhjhgjhghhggghfghefhffigfihfihfihgiggiggiggjggjggj' +
        'ggjggjhgjhgjhgjggkfgkdfkcflaelaemadmadmbdmbdmcdmddmedlfelgelgelgflhflhflgflfflfflfflffleflcflZelYemYemYemaembemdemefmgfljglkgllhkmhkmhkmhknhkohk' +
        'nikmikkhkhhkfhldglbgmYfmXfmWfmWemXemaemdflgfkjgkkhjmhjniioiipiipjinjiliijiiihjhhighiggiggiggiffhffhffheeheehdegcdgbdgbdfZcfYcfYbeXbeXadXadYZdaYd' +
        'cXdfXdiWdlUdoTdqSdsQduPevNevLdvJdrGcnDb',
      ),
    ],
    [ // u
      register(133.4,
        'ATiqbnnook5r2ssin/u1u/6541//37s355ut//2s4z15AQWfesx2+s5+98y12t68/8/+///4/////////////5//BINdZbgtypsw/9ypuw36//7///+4+///////7////7//CFOhWddrtklq' +
        '/zshiu4x516/+/526///////////////DEOfXdersjmp5/nehtt1351/+//18////////4///+//DDNeXddprjmq53megr2z391/8+93////////79///9//DDNeWcbprkmq1zlfgq1171+9' +
        '8//4////////6////49/DEMcVbampjlrztiafl002w/5332u///////7/+///3//DELbUZZiljluvthXijz1xn702yxs///+///77////+//EDNYYYainjim/vmbYoov3tpzx4vtr///////' +
        '/+/////7EDMcXbgpukll/qpfTrox2vk3x1wvl+//8///89/////9GCNXaYbhlljmz3ibcst2wmr2zxqpv/+7//////////6xGCLVYTcgiipsvqcTwm02pi2uzrmi/////////7/////6FDJU' +
        'aSbgghnsqpaRros0omzvyokj/9+3/////5///9z2GCLTaUbgjhimuwdXYkq7rhu3utlht//87//////////0HCLVYUkgjigkxnfWXnmwvjqywunij///3////+/////8HCKUYTehkgimsxcW' +
        'Yhq2ngx1uqkdx//0///////////1HCKVZVcejijlwseWioywlgt2zuljr//9+//////////5ICKVZWZdijkmvvdVio3tjiu00rliy//7///////////7ICKVaWceijklypgXlruzmet2ywpj' +
        'j///2/////7/////HCKXXXlejjlj1nlYYpt/ncwyxvqlg///3///////////IBLWaXkchjklyngWgnv1max0ysqkg///x/////3/////HCKWZX/chknl1nlYenv6mb2yzupli///5///////' +
        '////IBLWaXdbhkjkwpgXnoyvlcu0yrpji/9/z/////4/////IBKXZYcbgjjmwpgXno0ukbt2xqojh/9/y/////4////6ICJWZXWagilmtreVkn8phhtwwnker//48//////////6ICJWXWVY' +
        'eilmtqeVil6nfivuuljd0+8y//////////+zHCHUXVYaehlrupbUfixkbltrtlic+3+u/////6////6xHCJWYWcZgjllxoiYmo0skbsyyqokn/9/2/////3////9ICKWZXebgilmxoiZgqww' +
        'matzyqojl/4/z/////7////4IBKWZYbehkmoxuiZhq/rkhvzxomgz/959//////////6HCKVZYZehilpwsiZhp8sigzvwnkf5991//////////9zGCJUXXWdghkpvpfXal3rhftrulif737w' +
        '/////7////3xHCKWZYZdhillvqjYkrvsjbrzxomfx+054/////5////yHCKWZZdehimmwpkZesstkaszzqoju/1/2/////5////5IBKWaZbeijlmvqjZlryskdr1zqnhw/387/////6////4' +
        'ICJWYZYeiiklvriXiqwskfr1xplfx+61+/////8////2ICJVXYZehhjluqgWoowqjerzwojdw+63//////6////2HCJVWXaehiimtqfWfmxohgrwvlie2620//////9////3HCIUUUXcggjp' +
        'tncVbfymbisprjeh/z7y/9///7////7vHCJUUUZdhhjltqgWalurghsuukhg+1zt/8////////+1HCJWWWjfjjlkznkYYkpvmau2xqmiu/176///////////GCJXWXefilnm3oqdYho4odoz' +
        'wwpml/7/0///////////GCJWWWggjjmlwokYbqvwmcz22rnky/5+////////////HCJWWWdfijkmuqgXqpusjcrxvmkg350x/9////////+yHCJVWUaeggiotseXbizsgguqtjgg/1+z////' +
        '//+///7zHCKWYWkdghikvohYgtsujYs0wnkfr/z26/////7/////HCLXZXnehijkumiXarsxmZv0wplhr/386///////////GCKXXWoehillvnnaaqsxlbw0ysomp/4/7///////////IBLW' +
        'cZfflmnoxrlcquuvldqzwpmgy/x46///////////ICLWaYhehijkvkgWasqtiZrwtmlfw/u+5//////////7HCKXXXbfhhmkzmobWlp2kbp2ssnkg9126///////////GCKXVVZfhimlznmZ' +
        'Whn0kco2rpkfc7208///////////HCLWaYggiiklvogVgnxukbu4yqlfp/089///////////HBLWZYkgjjlkxoiXonwulcy52sokn/4/8///////////HCLXZYsgijllynkZdpy2oey51uol' +
        'o/7/////////////HBMXbajjlmoo1qnbcrx1mcy40tolp/8/////////////HBLWcZghlloq0voeiq+zrky/83xv3///////////////HBLXbZjgjjnm0onajqz3ofy+4ztqt///////////' +
        '////HCLYZZvgkkpo1rpdhr13si5/812yz///////////////GCKZZcpikprr2uqgg418rl4/40vvz///////////////GCKZWaefhmmoxulc0x5voh3/5xvsx///////////////GCJZVZbh' +
        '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' +
        'zKwJUr6uT9b2ADn6VGjS4kJ/SycKAyKxN1Q4bAjE5ZHhxTv/VpC5aCi5+GqHdQXGleB5T2pSAwIvL0Q0Y8f/zUCcqRl2Mg9gR1Rss2dPQPOAadxkFkXvAwHvN0R0Z9hBzWEdlWo4Ok8lQ3Ut' +
        'w/gOYHX/+c5nGnY6AxIwO3Y3b/jD1XGeiXq7QlAoS6XwzziSaIqa9U2kBqYCAwJwP4Z5eBmE2YGfXXr5QiEuW8ZwykeTTOPdBLvfCvU/AwIwP4Z5eAlD2XFeiWo6OiDoV6Zw1VgOXQImMBhZ' +
        'MmR9AwGvM2X3b+h/ySAacVj7JdAeQzXutXePZTSmR/TTeX2UAvEtKzDxV4Y2nJ0LXzZT0LeT2awHSdvRgaQiLgP0hyLGAuDqJvGsRySviEuCVxTSsAfIvNoEFZwLcpMhyZIxunBFArCoHsEn' +
        'LsNreAr8QuPOi5e/n/UfD0HsVqO3lLgN2X0AAm/mCl9fAkDpL0EINwLWfxsJo9PfWwLrDgvCdJjR3Yz/',
        '2AuvCekLVhKMlLLqLKvMJ1NK2NIYSQPbHmeO2ZI2XLpcJgjJrjEmiHniGajKSmGXnFVnHanEenHmlIsjHxfIdiHclGmkHuhHufJiiFdkGflFikEjkFniIudJlcHXfJKgHWeKjfKqdIbeIVgI' +
        'UfKbfGahFMgINeHceIceHZeGbdGbdGadFZcFacGicL2aY2Vg',
        '/AO/EN/IN4KNvMOrOOpPPmQQkRQiSRhSSgSShSThSUiSUkSVlSVmTVnSWoSWpSWqTWsTWtTXuTXwTXyTYzTY1TZ3Ua4Ua5Ub6Ub5UcyUcmWdYYdQZeNbeNcePdeSdeWedceclecued1ee6dg' +
        '+dh/bj/bk/bk/bk9cj2civdhpehkfhgghehhgihkjiojiqjirijqiiohhnigmigmignifoignigmigjiggifaigUjgRkgQkgSkgUlgWlgXlgWlgVlgUlgUlfVlfXlfZlfalfalfZlfZmgblg' +
        'emgilhllhmlhmkimkinjipjirjjuikwhkxglwgksgjlgighhdigcigbjgbjgckfdjfgjejjemjeoieqierhfthgwghxhhwgiugipghlghjhghhggigfjgdjgdjfdjfdjfejefjegjfhjfijf' +
        'ijghjghjghjhijhijhjiikiimiiqhjthkufluflreloekmekkejjeifehafhWfhTghQghNggKggJgfMffRffWfgZfgbfheghighnfiqfirfjqejnejieiefibfiZgiYgiXgiVgiSghQggRgg' +
        'UggYggbgfbgfaggaghagiahjZhjXhjUhjQhjMgiKghKghLfhNfjQfjUfjYfjcfhefhefgdffcffafeZfdYfdZfdZfdafdafcafcbfcbfcbecbecbebbebaebaeaZeaZeaYeaYeaYeaZeaZea' +
        'aeabdaddafdbidbmdbrdbxcc4cc/cd/bd/be/ae',
      ),
      register(266.4,
        'AQQeht0jZhwe0rzu4/+2w/AMRegw0gdsuixv1x9//6y/BLRcfwzgazuqvtwvx//546BKRcgvufVzvlwsxw2//346BJRcgsseWztltryy0/+20/BJRdgsqdYtrntq227/8z17BKSegsocYxrq' +
        'sp578/9004BKTffrnbbxo0oq9/5/3141ALVefqnbcsp0ms6/19356vAKYfd2mcaylpmq89/49y3eBJbaelqafsqrjv/////z/mBKcZfjmccusmjx/////38pBJZaeqkZe1ohiu5///4r6oBI' +
        'YZdgkWdtqlfr+///93wsBIZYdgjUetllgt8/7/5x0qBHWZcmhUfxfefs7///1m4rBHUXdjoSe1fheo6//73qyrBHVXdhnTewhmgl+//5/36yBIWfchnTftmkgm///8/+1yBHUgZioRfqkhel' +
        '+//58y0rBHVibfmTerlifn//+/68wsBHVgbekVeslqhm/7/+450yBHXjZhlUhuiogn//92/55wBHVsYhnTi1hjei8//15wwwBIWbZhjalsohij/9/69y25BIZeZlnXkvkoik++73+5/pCFUf' +
        'WmdSfshdcj37y0wp/nBIXZYhgddqphhi+//6225vBIZbYmlbhrklil//53/59sCFSkWmcSipjffl4/34zu3nBIWeYijceongfi+8/2320tBJYbXjhbcrmkhk//350z2wBJWkXmpZjtiugk//' +
        '027w5oBJXfYloblskohj//44/w/qBJXfYknejqkoij/9649v/sBJXiXnndhxjshj/48356ypBJWiYkpcntlqij///3904oBKWiZjkefrmnik//47638uBJVnYlrcnsjuil/830+v/qBJUkXl' +
        'pbltirhk//208v8qBJUhYjjderkoij/9z64z50BJVfYkidgtjojj//054x6xBJVhYkkditkokj/928507uBJUhYkqc5tiqjk/8338x5qBJVfXknbqwjojj/94170/rBJVfXjkbmwjmji/614' +
        '539tBIVhWkrauwioij/440805pBIUfWjmb1yinjj/811717pBIUhXjobzxiokj/822545pBIUiXjsbvxhrjk//51616pBIVgWktan8frij/430543qBHUiVkmZh/drgg8z7w910nBHUgVloZ' +
        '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' +
        '+Yp/Yp/Yq/Yr/Xr/Xs/Xs/Xs/Xs/Xs/Xs/Wr/Wr',
      ),
      register(355.4,
        'CGMglWeufjo0s//xCFQkqXwqh2k/z/9lCEOjhUwmorj8//5lEDNigRtlqhj4//9jEDMghQpnsfk7/98lEDKfiOrmpej5//3lFDJdhOnnsgkz//4nFDJdgNqlrdl0//6lFDJehMrlpclz//3l' +
        'DEKfcNnowZpx8/wlDFKeaOmnwYp4/+sqEEIecOjoxar751roFFFfdNhmvjp/3znpGEFehNhjovm/41loGEGdcNhiusq/12qoEFHebNkhpjo/63spFFFfdNhispm92ynpHFEehMhfpsj973nq' +
        'HFEegMhfqtl/5zoqFEGfeMhitnm94xnsIFDfiNgfoqg5+1kqJFDfiMhgnqh6+3lsHEEfgMggqpk84ynqGEGefLhiskm71ymrGEGfgMghpni32woqHEEfgLggpoi32wmrIEEfhMggoph36ylr' +
        'IEEeiMggmpg280lsHEFegLghqmk51yoqIEEejNgfmph491nsIEEeiOggmph387qsJEEdjPhilog037swIDFeiNggmpk4+3qsIDFfhOfhnmk/63vrKDEelQhklogx69xyJDFelQhimng179tu' +
        'IDGekPhimjg8/7tsIDGeiOggnfi+/6spHDHegOegrcl/42pqFDIffOfhqcl853pqIDFeiOghmii9/6trJEEehPghlqi5+4sqHEEegOfhork/52ooGEFffOehool/33moIEEfiOfgnrj/74pr' +
        'IFDfiOfglph175rvIFDfgNfepki263nsIFDhiOeepbh285stJEDjkQgirUg046wyIEEgjPgfuSk465xvIFDghNfcwTk275suFGFecNgezUk693msIFDglOhewTm45+wxEEIelRihvWfw574w' +
        'IFDcfOihvYjy67zsEGFbaNkorXl095rtEGFbcQinxXkx74ruFFFadRjnvYlw35zvGEFZfSmqubkv3/wuHDFXiWowsfms/4quIDFWibeoibln+0t/IDFUgdZ9lfns8zt4HCMNphVjjblkuz/s' +
        'FELHqXTgiXfkswy1',
        'AeyqTH2n+JdudMVAAg2xoKyw8Oksa8nIAe5zoHaw/fkeXCuKAazph4IfyRL9XKOiAWvgYv7OgGyOSbq4AXyhYz+SjL4bOdyCAb4nf+Fh2mPtCMQzAc5qjBKl9pUz4RVzAa2mg7Fg3fNqIOcv' +
        'AVxgav4TpE4U8Zs/ATvdYr0RmC1R3Xp8ASuaXoySeF0PwSl1ASuZWmyQZF0IsQiyATtaWnzRbB0wtSl0ARrZUkvOc/xkpMduARsYSjuOfByhpMavARsYSjuNa+yknLatAStaUkwOY6znrSex' +
        'AStaUkwOZ90nwUg0ARsXSjvOZ+2orQizATvZTnzSc/7xvYt9AUwdWq3WgEA34f2FAStaUlyQbC3ozVm3ARqXRhuMW/xjqMgwARqWQhuKV+wjrMgyARrXQivLV+xmtQh0AStZSlyOXA1rxWn6' +
        'AStaSlyOX/2uvWq7ASsZSjwMW/0psQm1ATubTn0QZA5wxXs7AWxgXv8ZjIED/j8MAXyiZz/dnMMNGpITAVvgXu7XhHC+Cj4FAVvgWs5TeG9W9br7AY0nb2CivaUaNwbuAZ1pf5GlydUbQ0Xn' +
        'AYymd1DfsVMWJrLaAVthXt6UhJ/B6b1HASqcTlzLZBxRvMjxASqcSlyKYAwTtKhwAUvgWr5TeF780X1CAVxjYu8VgG/+3b6LASufTmzKV6wpsFgqARrcQjvHQ2smmBcmASteSnzLV4zzrJpt' +
        'AUxgVq3Pb975wQw7ASveSlwGS6upoFlnASxfSkvFP+rlkDjnAW7pav7SqOFOAcPXAV6pat5PoA+EyU5CAT1kVnyGj22+qNr1ARxgSitAhvvsfCenATygRiq/Xtoua/enAY5vZek5TsnulHow' +
        'AU0kTks5npouoGjpAQvfQip3qlneh/ZfAPtePgnykjjeY6baAOqbNbjrXebdQzbNANnYKWcfQXQTIxY3AMnWGSAYRTKNC4TmAMrXDJ5STTHNA0PjAL0aA+5NPVEM6uLeAO5bD9CxbuRukYJL' +
        'AVhQ37aPu4H3nWGI',
        'IAaICQYAKgAEeDFZFIXFKZGIdHFnOHuVKpZJkdGfcEndJufKlgGfiEihGlfHdjFcjGijElgHjhFhiEfiEeiEjiEdiFbgGXfLeeEggEVfNXfLZdIedEjeFjeFcfGchGkhGkhGfhEbgHgiEfiE' +
        'XdMZfKgiEqkOYfOMUHgeIwiJthNngJkdFjaFmWLpQPkAVKAb',
        'AJVAJUAKUAKTDLTKLTPLUULUYLVbLVdLWfLXfLXgLYfMYfMZeMZdMabNaaNaZNaYNbYObXOcXOcXOcYOdYOdZPdaPdbPdcPddQdgRdjSdlTcnUcoVcrWctXbuYbtZbracpbcpbcpcdpddnde' +
        'kefheffegeegedgfdghegkegnefqfftfevfeufdsgepgengflhfjhghhgghhfhhehhehhghiihhlghnggngglggjggghheihdiiciibiibiiciieiifiigiiiiijhhkhhlhhlhhlghlghkgh' +
        'jhhjhhihiihihhighifhifhifhifhifhiehieiifiigiiiiijiiiiigiieiidihbhhbghbggbggbggaggZggXfgXfgZfgcfgefgfggfggfggfggeggcgfYgfVgfUffUffVffWffXffYffZef' +
        'ZefaefbefcefeeffffgffhffjffkfflfflffjffgffeffcfgcggbggaggbggcgheghfhhhhhjhglhgmhglhfkhgihghhgfhgfhgehgdhhchhbhhchhdhiehighihiihiigiifiichiahiYgi' +
        'XfiXfiYfiZgiZgiZgjbgjdhjgijkijpjjrjiqjimjiiiiehiYfiRcgKZeIYcLYdQaeWbgbdhgfhmghsghwhgwhgwhfvhfuhfthfrheqgepgengemgdlfdkfdjedjedjddiddjcdjcdkbdlad' +
        'mZdnYdoXdpWdpUdpTdoRdmPdkMdeKcYHcREcKCc',
      ),
    ],
  ]},
  // f8
  {lead:true, vowels:[
    [ // a
      register(266.2,
        'AXZXciknstzgdkfpow31tlBMMXcjrt21rprpwy3///83CLGSZcwps1oj5olyps//+zDJFKRgnhmyrYlobgsqu//1EIGIRfilntpfiggilo21/8EIHHRfikkupdgggdjm43//EIHHPihijspe' +
        'ffbbffh9/9DKIINigiltphdhdaebd8/5CMIJNifimsogehdYedf0/4DJIIUeclnoibicVYdcr//4DJGLVWhspmicfbUadd+/66DJGNUYhonldjfYVaah//26DKERVXfklqacdWWdby/4z1EI' +
        'FPSWhhimaYZVWdf5/3v0DJGZRZkjjxdZdWXefp//17CJGYOYlki2cccWagf7/6z5CKHdNYijlpYchZafel/+z0CKHZOYhkmqZchZYdch//2yCKHhRYinoqaceVafcn/+04CKHgPailopXdhZ' +
        'bgdl//1zCKHcRZilozWceVage9/323DJGTRWfjokWcbSdgb3/4u5DIFTRVeiogVdZRegc8/2t1CJGTTUeqqkYgbUfhez/4/5CKGXTXhqptdfbVfhew/429CLHbSXipo6bdbWfii//3z3CLHe' +
        'QXjoq2aecVcgg0/3y4CLHmOYilpuYedWchgm/804CKHjNYikpxYeeWcihp//25CKHZPYilo2adcTdjhy//48CKHZOYhlpwXfcUejf0//1+CKHYOXhlp0YfcUejf0//39CKHZNXiloyYdcUdj' +
        'hy//18CKHXNXgkntYdcUdigt//2/CKHUOVgkooYdbUgkgv//y8CKHUOVgjooZdcUfkhv//1+CKIlLVginzXfeWhjgq//4uDJHZKViijtWheXegf1///zCJHYKWjjkvWfdYehf1//9wDIHVMV' +
        'ijkpYebYfgez//75CJHaLWjjjxWbbWdhg6/+9wCJHeMWjji0XcbWegh5//9xDJGXNWjkjsYbaUchjx/+80DJGVNVikkqYbbTchhu/+9+CKHWOWilmqZbbSbiiy//5yCKHWPVgmnraaaScjjw' +
        '/75yCKIfRVgqo9dbbXhjlr//73CJGTTTfpokaZZVfjhy/+6zCKGVSUgpoocYZYglkp/94/DJGSRTeomjVdaVejgx/+6+DJFSPTfmkhUebRahex//70CKGeQTgmmuUZaScihu//74DKGWRUhm' +
        'mpYYaRckls//70DKGXSUiomuYXaSckmu//71CJGdSThpntXYZUcgjs//83CKGiSTiqo0cVaYdiko//41CKIWSUjsozlYgcclnp//73BKJTSWkqouoXgecpon2/86CJJTTWkqpwnYfdeuto1/' +
        '52CJIWTWmrnzoZgcdooq//93CKGcVVmqnuibgbeloq/+44CLGRXXnrqneceZkonr//9xBMIQesnszslnvo3z/4///6BQNPcejqy4dsmb/2xz///+',
        'AeggqUJ5VJHaYxR6RIHerpAeksyYE1ZZIeU4SUp832kfAfox8ZwAc9Ll87ZnrAgrQLAfsv/dvIg/Yr7Ugr/Oep+FAfsv9gvGe8Ys5Sht/Ndp0BAfrw8htFe5Yt4Qjt+NPnk8Afry9hvJi6by' +
        '8UmwBQSwt9Agqz+ctJk3ay8Ulv+QVSu7Afpz+csJj1Yt5Sjr5NTRj4Adpw/crLi2WpzNkn3ONR+1Aano+ZoDXwONl6APfdEfBUAbnlAbrJbtSSi5BMfffd7RAfpAHj2WsZetJbdw7hGfxFAg' +
        'rAKm4XuVjwLdgyAE/jzGAgsFLo7YxPl0Qhl5LI9p6MAgsLLo6XwChyQgl5LA3s/SAerhKi0Ss/dtGYdu+3TjxyAcplIewOm8Zn7OUkzxGRhpAcpjHexOj7am4MTjyuHPfqAdpgJfzQm9bo7P' +
        'Xo30RSlxAepGJg2SnKap/QWp42UStsAgqENk7ZsVgvHVf2BIHg9QAgqANi5YqRftERfz8FFd2JAgp+Lh2VlPbnAOXt53xVv3AfqCLi5UlTgpDTbyDC1Yq1AfrFMi7UlQksEWezFC0bu4AerE' +
        'Mi4TmCksCWeyD/qbv8Adr6Lg0QmAip+UbuA9bZs8Adr9KgyPnAfo9PYr82bTj2AesFNl4VuTkxJWi6LhQfDEAfsGOm6XvXlyJVk8MVUhCJAftGPl6XvWmxIVk7MTZiBIAftGPm6XvXmyIWk8' +
        'MUQkBGAgtGQn8Zxbp1LYm/QXOpGIAhtFQp+c0du4NapBTXQvKgAgtFQo9bzdu4MZpASTSwIRAftDQk5XvWmzJVl9MKVnAIAftEQk5VvWaxKTi8HMzm/GAgtGQn9Yydf1PYoCNU+wLRAguGQp' +
        '/b0hn4ScrFRXE0QYAguGOn9Zygo2PapCPUBxLYAfuFNm7XxemzNYm+NQ5sGTAguHNo9Zyhp1PamARV8vMQAguIOp/bzir2QbnCTYByPNAguIOn/cyhs1OcoATbCvJNAftHMl9bvis0McpAVh' +
        'BuKSAesDIg2TlinnCVpThpD5TkAgtEMm8Xviv0PbpEZcHzMuAguGOn+XwjrzOcoBYbExJ5AguGNn+YvhjwMbm+TZ5tJQAguGMl8YvgguKak7PW3oFTAetFKj5VsdjrFWg0IO+i5NAetFKi5V' +
        'scntFWg0IUAj5MAetFKj5VtdpvGZj1Jd2o/UAds+Hg0OmVjn+TWq79uZp8Acs0FfyKkQkm9SVr8DCZp8AbstCdxEf7jh7ONn2/DRc1Aarr8au9Z4WayDBbs232HdAZpq6Ys5V4RWt76Tkvwt' +
        '/UAaoq7Ws6V8QUs46RerswATAbo3+Yt+YLUWv6+Ujrh4EPAeo8BcwCbNacz7DbvwrAT4Ajp7BepGbLhc25GZxxrEZ7AhqyAbh+bLjY7YdRu3wKeB',
        '5Ab1DSXYcKbYKcLKbLKZLKYKKYLKbLKiKQkHtpNylHjhFijFZhJWhHdiJYfKihGugL5hJvbKlbFibFgcFYcJbdKicEkbFiZFicFlcEqcJpcIZaKhfFidEmeFfdHdfJjgEkgEkgEghKYeKqjJ' +
        'kiEkjEikGYjKglIcjLYjKVhJOdIKbKLaJSZKgcOtfQ2SP2AY',
        '8CU9IV/MX6PY2SZvVanXagYbZacSbcMcdGddAdeAdeAeeAefAefAefAdfAdfAdgAdfAcgAcgAcgAcgAcgAcgAcgAcgAbgAcgAcgAcfAdfAdgAehAfiAgiFhiHiiJjiKjhNjhSjhYkgflhmmi' +
        'unjzml1ml1ll0kkwjjsiiniikihjjhjjhjjhjjgiigfigcifaieZieXieXieXheYheYhdZhdeiejigjigfhfageWgdXgddgejhfnhgqhhthivhixhj0gj4hk8hk9hk7hj2fixegrcfocendd' +
        'nddmddledkedkddjecjeciedieeifehfeeeeZedUdcTdbXdcdeehffjffkffjefiefidfjdflefodfodfmdfjcfhcghdgidgjegkegkeglegmegoegqegregregrdgqdgqehqegpegleggdg' +
        'bdfadfdeggfhjghkghkghkfgjfgjfglffnfgofgnfglfgjfhgfgefgdfgdfgeggggghghjghkghkghkhhlhhlhilhilhilhimhinhhoihnihhhgYgeSebSeaZfchhenjfrjgrjfqifmifkie' +
        'lifojgojgnjhljiljjmkjlkkjjkgjkdjkbjjZiiYihYihcjhhkilkjlkjikidjiZjhWigWifajgejhgjgcigWheUgdTgdRgcPfcOfbNeaMeaLdaLdZLdZLdZMdZNdZPdZRdZUdaWdaaeadeb' +
        'heblebpebsebudbwcbzbb1ab3Ya5Va6Ta4PZ1LY',
      ),
      register(530.0,
        'AOfrygj2/68BHhrqcor157BGqssderz26AKoo3Zku566ASkovcmr/+/AKfqufqu69/BHdrrgjv35/BGdqqhiz5+/BGdrthly7+/ALgo1eiu/45AMemzfir4+yAKbjqji0y7yALYgniftv7xB' +
        'Iaixqiy+4xBGXhnpry/68BHWgnko5/53BKWfnhi44//BHVfjfh2955BJUfmdl568xBJVgkgj0120AOVfpjex735ANWgtmkw2+0AQWgqlj0/+/BIYitnm0785AKWimlo24/2ALXitnl0/3vCE' +
        'Yjino0u4yCEZlfpq1t/2CEYkgjm1t+1CEZjfip0t4xBHZilek0w2yBHbjjfnxp8yCFakeeo+t64ALbjkbu1z/7ANbjmd00386ALbkpevz0/4BHbkgfq1z7xBIbkgfmx34vBJbkkgfx62wALb' +
        'kjdkz9/zALajgejx/8xBIajdhiy/+wALbjhgjx//1AKbkkkhv/+xANblmijv+/yAOalkmht/90AMalllgv//4BIalhmnx//zBGZlfmiu//vBJZljjfw/+tALalllht/8yAZboooiw//+AMbn' +
        'nmgu//9AKcoooft//8ATcrquhu/+4AVcruqft/8zARdv/qfw//5APdx2rew//2APez5nfx//0AUey6ohw//4AOexzuq1793BGb0pry2//2APdun5y2///CElzsokz/1j',
        'ACzAlmvaBlJAE17okzYDrJAG55rl5cHq5AID6wr9oR/hAJF8yuBtdBiAJE8utCtg+UAID4qqDqa9VAIC2ql/na+fAHF4soAseIsADM+y1N9xTAADO9w1LA6wAAGM6rq96Fn0ADM6rm43DfyA' +
        'CL6mn99Do2AIH3lcw7Jl3AJG3ldg5ap2AHG4oeg6co1AJG4pdg1co5AJF4qeh3fq8AIG5qfn6gu+ADH6oks9i0+A/J7qltAly8A9J7niuBm0JA9J8lhzCpBOAIJ7ngq9fBJAMJ5leq6f0GAL' +
        'I4mao3fo6ALJ4mZm2fl1ALJ5mbh0edxANK7oei2ghxAQN+sjm/tq6ARRAvkpEv4LARTCuloJnCOATWEwptTpKbAWZGyrIWwUpAUaFxpOXvavASZDtkOUnXpASaDtiOTmUoAUcFvlNUpYsAVe' +
        'HvmNXpbxAUeHtkMYogzAScGpgFTjcrATdGqiJVhdwAVgIslQbll3AVhKtoRdno7AWiKtqRgorAAUhJtsMdnyAASeFooAVeLfAQcCln6NZNfAScDnq+PbVqATdEptFWfbyASfFryJZkd5AVfG' +
        'tzIanc2AVeGuyGZyj4AUfIv3Ib238AOgIt+Jd7v5A/hIrEIcus1A9gJpFHbffwA9eMsEHYhSsAEdPxGHXxHmAOZS4FLY0CUALTS07NNzA4AIM5s1ALM/vALJ1nxCQSBj',
        'xAJsAHlAGfAGeAGjFFnJEmLEjKFVKJUKKeTHYSKUWKhXGgZGbZIhbGdaHfbGZXJbYHYXJVdKgbFhaFokEqnEonEnnEiiEkkEooEgjEeiFikEonEllEklEilElmEpoEilEmnEfkFelEilEnjE' +
        'pjEigEggFWeHedFedFbaGXWISYHQYGRWHZVIqSJ3QL5BJ5AM',
        'xBhwDivFitGisIirJipKinKimLhkLhiLhhLgfLgeMfeMfdMeeMefNegNfiOfjPglPgmQhmRhnRinRinSinSimSimSilSikSijSidRgWQeTReVSeZTeaTeXTeVTeUVfWWfaXgeYhhYigYicYh' +
        'YYfUYfRZgQagUagaageaggahhbjhcjgcjgcjgciecicbhbbgbbgbcfbcgedhheiiejhekfejddicdhbdhddhfdhfdhfdicchZcgYcgYcgZcfbcfecffcgccfYbfUdgTegTfgVfgaefeefgeg' +
        'geggeggdgfdghehkginiloklolmnklmjknjkqllrnmrnmqmmomlollnllnllnllllkjkjijiijhijhijhjjhkkimljomjonkomkmmjklhikghjfgjefieeideidejeejdfjdikelkgmlhnli' +
        'ominlimlhlkhlkhkkhkkgkkgklgmlhmlgklgilfilejlfklfllfnmgpmhqnhpnhomhmmgklfilegkefldilemmfpmgomgklffkdckcclcdlceldfldhldhleikejkfkkfmjgnjhpjhqjiqji' +
        'pjioiimihkhgihfhhfhhfghegheegeafdXfbXgbZgbcgcdgdegdfgeggfggfefeaedXdcXdbbdcgdehdfeceXbdWbcUbcTbcSbcRbcQbcQbcQbcQbcQbcRbcSacSacUacWacaZcdZchZdmYe' +
        'qYeuXfyXf1Wf3Vg6Tg8Sh+Qh/Oh/Lg/Ig/Ef/Ae',
      ),
      register(715.2,
        'ASlYY11uARgbX0w5ARfaWzz9APfcY30/AOgda81xANggc92uANggc76xAMfha04yALfic27wBHbnh83/CFZppz5/DEZogr08DDWuct8/DDVsdu6/DDUtgx//DDTtfx7/DDSwfx8/DDSvdz6/' +
        'DDStf1//DDUsg1//CEUtj0//DDTtg1//DDTtg3//DDSsg38/DERqfz7/DERth7//DDRrj+//DEQpi25/CEPof04/CERtf48/CESth7//CFUug///BGVti5//BGWxi145CFWuj234CFWxi319' +
        'CEVxe14+CEUug348CETsg659CETtj879CETtj446CETtl738CETvk343CETvk4+4CEStk264CEUwi473CFVuj171CEUsi35zCFUzj220CFUuj20zCFUwi2z2CFV7iy32CFW4kw/5CFW5iw08' +
        'BFY2kyx1BGavixyzBGavhv13BGaxfv34BGawev84BGazfv17CFZxgu48CFYolx4/CEYmx/44AZfenw//',
        'A70CKMbxA72BKASoA82CH9PcA72BD7O1A72ACCu2A73ADNt3A75CHVw7A76FLYv+A98HPcyBAAAOWqKFAEFaU7TkAGImGBbmAGHf89UkAGGX67MWAGGT79NQAHHR79NPAHGR79IRAHGP58FU' +
        'AHGQ14CWAFFQz1/UADEP11CMADDO12DIAEDNz0DEAEENyyCCAEDLww/EAEDKtw8HAFEKrx6MAEEIuzAMADDIx1BOADDJu0+QADDMs0CMACDPs0MFABCRv2N+A/BPx1J+A/AQy0HAAAASw0H/' +
        'ABBWwzF+ACCSv1C+ACDQw2B/ACDPw4AAACCPy5AAACCOy4/AACDP04A+ACDQz3B/ACDPz28+ABCPyz16A/BR0zt6A/BR2zp6A/AOzxn5A+AOyxk3A/APzzk3AABXz4o8ABBd05u9ABBd04x9' +
        'AABZz1v6A/Ca01w4AADd14z4AAEe2836ABEd3965ABFc1654ABFW0461ABFQ02F4ACEQ1yNXAEBUqVNY',
        'RAIUAJaALfAJiAIjAIhAIeBKaCLdLMSWJKkFgfMkkKlnJhnMfmNmpJlpJglMcjOimLimLinLdlOloKnpIdmOYiOimLhkLohHneHdbNaZOecNecNifLkgJmgIhfLjgKfhMfgMoiHgeMaeOYcN' +
        'eeMbbOfdMkfJngHmgIgbLhZKkZInZHoZHmXHhVLWQPJILJAL',
        'RAXSBXTCYTDYUEYWFYXFYYFYaFYcFYdFYeGYfGYgGYhHYiHYiHYiIYiIYjIYiJYiJYiJYhKYhKYgKYfKYfLYeLZdLZcLZbMZaMZYNZZOadQbdSbaUcZVdWXdSaeNcfKfgIhgKigPhgWfgceg' +
        'gfhihhiihjihkjhkjhlkhlkhlkhlkhklhilhhkhhkhhkhgkhekhfkhhkiklilmimmimmimmilmilmiklijkigkhejhdjhdihcihdihgjhijhikhikhikhhkhikhjkhilhilhilihkigkhekh' +
        'djhdjhfkhikhklhmlhnminminmilmijmhglhdkhakhXjhWihYihbiheihgjhikhjkhikhijghighigjhfmhfohfpgfpfepfeneekeehdeeddccebceZceZbeabfdbffcfedfedfddfcdfcdf' +
        'edgfeggeghfgifgighjghjghkghlghlghmggmgglgglggjgghfggfggfgifgjggkggjgghggfggdggdggdggfggigglhgohgohgohgmhgigggfghfghffeffaefWegVdgVdgYdgcdfeefeef' +
        'eeeeeeceeadebdedeeeeeeeefeegeeifejfekfelfelfemfengfogfpgfogfmgfkffheegeegdegdefcdfcdhbdibdibdjbdkbdlbdmbdmbdnbdnbenbenbenbenbenaenaemaelaekZejZe' +
        'hYefXecXeZWeWVeTUeQSeMQeJOeEMeAJeAGdADd',
      ),
    ],
    [ // e
      register(264.8,
        'AVbhaXUSZWXhlXUWYW0222CGMbdaaekomttvlw02////DFJeeURRcfehecclvz////FHJdcMJKXcXZaXYfpq4666EIJabNJKZeUYbWXdjjy000DHKndOLNZaSWbXZcehtwwwDHLWbOKMaZUT' +
        'ZXWadlknnnDHNUaOLNZbUTaYXdgnloooDGMUaNKMYaUTZWWdhnoqqqEHLVbMKOYZUVYTXcef2444EHLXbMKPaXTVYTWacd6777EHLcbLJQZXSXZTYacd////DIKobLJRaYQVZUZbgj////EI' +
        'LpaKJRaXPUYUYaee7999EILiaKJRZXPUXTYZde8///DILgbKJRaYRWYVbbeg////DILmbKJSbYRWZXbcfi////DILmcKJRcbUXZYbdin8+++DILpcKJRbaUXYXbdjo9///DILpcKJRcaSXZY' +
        'cdio8///FJMcZHGQbZVXSWbbjp////DILlaJIRbYSXYYbcgqz222FJMcZIHRaZWXRWbbkr9///GJMcZHGRbZUWRWbbjo9+++FIMcYIHSabVXRVYYfpz111EIMhXIITYZSWVTXZcrvxxxEHMY' +
        'XKJSXXVZXTWZZs2555EIMgXIITYZTWVTXZbtuxxxEIMfXJITXYTXVTYZbtz111FIMbWIHSYaXXSTWYfux000FIMaXIHSYcXYTSWXeuy000EHMgYIITYZVXVTYYdvwzzzGJNZXGGUZZYYQTZZ' +
        'iv1222GIMZXHGTaaYYQTXYgv1333HJOZXGFVaYXYRUZZky2333GIMZWHGSacZZTSWYfy////FIMcWHHTZbYYUSWYfy////FIMeWHHUZaYYWSYYex////FIMcWHHUZbZYUSXYey7888FINfWH' +
        'HTZZXaXSYXYs4555GINeWHGTZZYbYSYYYs7888FHNYXHHUaZZbXSXZXr/999GINgWGGVacZZXTaadz8777FJNbVGGWbcaYUTYZe0+999GJNdVGGYbcZZWUabdy/999GJNeVGGXbcZZWTaacy' +
        '/888GJNdVGGXbcZZWTZbcy+777GJNdVGGXccaZWTaccy7444GJOeVGGXbcZaXUabbw3222GJObVGGXbcaZVUabd06555GJOdVGGWbcaZVTZbcx3222GJOhVGGWbcZaXUabZt2111GJOhWGFW' +
        'bbYaXUabZs4222FHPUVHHVZaXZZRWbZi7666HINdWGGVaaZZWRXZZv9888GJNZWGGWbaZYSTXZbz7777FJNdVHGWbaXYVSYZZt6888FJOfWGGXbZXbXUZaYq////FJOdWGGXcaXbXVZaYq//' +
        '//FIOfWGGYcaXaWUaaYr////FINeWHHZcbXYVVabcy4666EINXWHHbdVXaVagen//+++DFMahQPchbbaagkm1/////ANdieXWcngefow4v86/888',
        'AXcnI5S9egCjbcmNog3BmqAYdnKzm+Xk7Gemu/DhzqZJAafpTwr+Qp7Jhs0BOs3aJLAbhqayt+Tv9Nkx5GTt3QQWAaisbzu+Vv+Mjx5HWtrQSdAXimYwq4Tr7Bas2ETobTBcAVihVulyQp28' +
        'VoxBQfVVCZAUggRqesIiu1Ibj0BML69/ATeePobqFdpwFWbr6JG4w6ATgeQoetHfrxJYdu8LH5n4ATgdRngwJftxLYfw8HL5jyAUhdUni1Miy3PZj0+GI9nxAWifYrp9Up5Hdk1BKRMNxBAW' +
        'jlbtsCYt9Miq7HRZRZ5HAVjgatrBXs9Kfn5FPZOU4DAVjfaspAWr7Jel2DMaKQ3/AWjdatrBXr7Mhl6FOdGX5BAXkCbvuDZu9Rnp+LSjHj+LAXkIcvuDZv9Soq/NToEkBPAYl+dwwFby/Wtt' +
        'CRVqEgFOAam9hz0NjAGgz5Ncg1TYdjAamAgz0Mi8Gez4Mbf3SPcjAamAgz0PlCIhy7Odi6SQdmAbm/hz1RnEKiz9Qfm8WUdlAbmDg01RnBKj3+Sip/aVhmAZnYezzNk4Ji58SimDeFjpAXmg' +
        'ZvtFcu/Ups+QWib//JAXlaZutFbu9WrtAQWqS1FMAYlSbvvHdx/avwFUZuU8NSAZmIdy0Nj5Eh45Ndh9YMbfAanIf23Qm9Jm+/TkpFiSnpAZnIf12Pm/Jm99ShjCkfxdAbnDj36VsPRuDHar' +
        'vQsi03AcnDk37WuQTvEJctySxi13AcoCj37XuQUwEKdtySzh24AcoFi46VsMRtEIarwO1U12AaoJh35SpBOqCEYosH7FsxAZnLf14Qo9NoACWlpCADlrAZnLe03Pm9Mn+ATkm9DBimAYncdz' +
        '0Nk6Lk4+OgjxM8biAXmiaxxJf2Idw5HbepK0RbAWmjavvGe0Fau1DWbhCoNXAXmUbvyLh4Ii16LbdnC1XZAZnKew2PnAOo+CWlo/JCloAZnLev2QnAOp+DWmp8PCkoAZnNeu1Pm/No+CUlp5' +
        'XAhnAZnNeu0Om/Mn9BTlp3YAgkAZnNdu0PmANn9CTmq3bBimAZnNdu1PnBNo9CUmr3cBimAZnKdu1QnDOo/DVnr4eBjnAZnLdv1PnCNo/DVnr2fBjmAYnRcvzNk+Kk5+Ohnwb7cfAYnmbuwK' +
        'h6Hg16JdklW3XbAYmrZvtHd2CZw2BWfd9ySXAYmBbuwLh8Fg25KaedysbWAZnFfw1RoHMo/BUlpxzagpAZnJgw1Qp+Mp+CUmrx2SgoAYnefvyNm7Kl4+Oipt3LdiAWmhdtuKi4Fey4Gbime9' +
        'TWAWlbbqsIf0BbtyCVaff3KMAWkGcnsKg5AcrxFUWad+DKAYkAinuPj+Fgs2LZUZXIBNAZj/jluOl8Kiq5MYUPYHJXAWi8XheJt+Ono4JV84UFNk',
        '4Ab4BS4VU4bUsZZaUZJTRIRJIQHLTOPVNXYIiaLgbPcaNcYMgXOjWJhXLjXKxhRiWMyfQ0hNreKgeSUbHddPcdOpgJmfMheSzmPvhS1qNqhMkgIhgPjiKXiJVlGQhOdmSjlKglRflSglRfmT' +
        'dnQioNgnRZnJYoKIdLgoYomOfiXYkJWjFajPmig3el4Ra4AW',
        '/AM/EM/JN/MP/PR/ST/UV/WW/YX/ZY+aZ7ba4ba2bbzbbwbbsbcoacjabfZbaZbVYaRYaMXaJXZHXZFWZDWZCWZCWZBWZBVZBVZDVaGVaJWaLXbMYcMYcOYcPYcQZcSZcUacXacbbcfbchbc' +
        'icdjcdjdehdegdeecedcecceccdccdcbdbbccbcdbcebbfbbgabhabiabjZajZaiZahZahZahZahaagaagaajabnbcsdewffxggvfgrefmceibdjbcncdtefyfg1hh2ii2ii0hiygiwghufh' +
        'rfgqfgpfglfggefaeeWeeUddUddWdeZeeceedeeceeceebeeceeeefhfflgfpggrhgrhgqggmfggefbdebeehffogguhhyjizkjzjjxijvhiviiwiiyjj0lj1mjzljwkjtjjqhinhhlghlgg' +
        'kggkggjggiggggghhgihgjhgjhgihgehgaigXigWigWjgWjgVjgUjgTjgRigQhgRhgTigXjgdjghkhjkhkkhjjhhjhfjhfjggjghjhhjggjgfjgfjgejgfjgfjhgkhgkhfkhekhfkhekhelh' +
        'dlhdlhelhglhilhjlhjlhhlhflhelhclhalhZlhZlhalhalhYlhUkhOihGggEggHghPiiYkigljoljslisliokimjikjhhjhfjhdihbihZigYigXigWigWigWigWigXigYigaigcigfhgihg' +
        'mhgqhfugfyfe3ee8de/bd/Zd/Yc/Vb/Sa/PW/KT',
      ),
      register(531.2,
        'AZagknfm2zzAdQTkfXdx11AcQVocYbzzzAkUXmfhi155AgWXifnp255AbVXjghq688AXUXhgkp977ATSXjgdp+33ARRWhfan744ARQUjdSfu33ARQUkbXgt00AQOSgaYgt00BQNQdWTfqwwB' +
        'WLOaWSfpvvBWLNZVRftssBUJMZXTj3vvCUGKYebkrwwCUGJamchqwwCWGJcnWhouuCaGJcfWkouuDUFJdfamtwwDUFJbcZoxyyDVFJcbXoyyyDUFJceaowyyDTFJafds455DUFJagcrw00DU' +
        'FJcgbouyyDVFJcebnvyyDUFJcghqx11DUFJcfepw11DUFJcehqw11CXGJcfdopvvCXGJdfannuuCTGJdheoryyCSHKYjorpwwCSHKXhlsrxxCSHKYghsu00CRHKYgnsu00CTHKZilsqxxCVH' +
        'KZkjrqxxCUHKakotpwwCUHKakkqpwwBUIKajrtpwwCUHKbjivrzzBVIKZgjyqxxCTHKbjkyszzCUHKZjrzqxxBVIKahl0szzBXIKbihxv22BYILagi0u00BVILbffz488BVILbddww22BbJM' +
        'XcewtzzBVJMaabw033BVJLZbbzv00BYKMWaav033BbKMWZZty22BbKMWZYtw00BYKMWZYs666BWKMWYZtw00BXKNYYYpouuASNRZgdtsyyANSamjwzx33AZcdnymy022',
        'AI4idmfgpNbAJ3ixkheoPaAR4n9rmhqioAZ6Egx2qBnuAa7HvzJyIu3AY4Gv1L4K09AW3Fu2I7M3DAU1Du2H/P1BAS1/r2FCR0/AT18p6EESxRAT26x7BGPzQAR22K56BH4IAR30F43/E8GA' +
        'T5yG65CJ/KAV5yJ77DH+LAV4wI78FQ8JAV4vF6FSd7LAV4uFQPYfVVAW5vIZTbhcfAW5wNdZcicfAW4vTdXVaObAW3vZcWSUNbAW4vbdXTVPcAU4vVeWSWNbAT3vRcVRYJXAU4vRbSRXLaAV' +
        '4vUdQRVPdAV5vZeQRUPbAV5vafOQSNXAV5vagORSNZAV5wagRTWQcAV7yahUXaVkAV7xIhUXZXnAT5v/hQUVWhAS4v/qFTVgwAS4u9u6SUl3AR4u5t3QSj3AR4u4t2STh2AT5v6u6VVlAAV7' +
        'x+yAaatKAW8y7yEabvMAW8y4vKaZrcAW8y2wEaZvSAW8z1z8Ya1SAW80227ae5OAW8z325af1LAW7z423ch0LAZ80357ch0SAc91x7+Xf3XAd91y9+Xi3WAc80088Rg3SAc8z199Qe5RAf81' +
        '0/+Tf9SAa80196Ai8SAY800856j8SAY800968m9SAZ810+78q9SAY810+78u8SAX700856v6QAW7z0623w3MAV70z400w1KAS85T31453OA/B9PC3DH3QA8H+GMmGPSS',
        'XALYBJXBHXCGXEGaGFeJEiMEkPEhUEiXEmYEjXEcXHdXGdYHgbFfcFbcIZcKgfEggFghFjhEliEiiEhiEfhFghFhiEgiFafJcgHifEifEjfEkfElfEieEdeFgfEhgEigEihFggEkhEjhEgiE' +
        'ejFdiGghEehFakHgkEgkEckFblGblGckFdiFdfGcYJXANIAO',
        'XBWXEWYGWYHWYJWYKWXLVXLVXMVXMVXMUXMUXMUXNTXNTXNTYNTYOTYOTZOTaPTbPTcQTdQTeRTfRUgSUhSUiTUjTUjUVkUVkUVlWWlXXjYYhYZfZafZZhZYiaXkaXlaYlbYmbYmaYlaYkaZ' +
        'jaahabfacdadcaecafcafcagdafeafeagdagdbgdbgebhfchgcihdihdigdjfdjfdjedjddjbdjadjZdjYdjZejaekcfkefkggligliglhglgglegleglfglghlghlhhlihljhlkhlkhllhk' +
        'lhkkhkjhkihkihkihkihkihkhhkfhkehkehkfhkfhkfhkghkghkfhkfhkghkhhkihkiikihkghkfhjdhjbgjagiZgiZghaghcgiegihgiigiigijgijgiighighighighighjghjfhjfhjfh' +
        'kfhlghmghmghmghlghlghkfhifghfgffgefgefgdfgefgffggfggfggfgggghgghgghgghggiggigghgfihfigfhgfggfggfggfhgfhhgjhgkhgkhgkhgkhgjhgjhgihgghgghffhfeifeif' +
        'eifehfdhfdhedieeiefhefheghegheghegheehecheaidaidajdcjdejdgjdgjdhjdhjehjegiefjdejddjdcjdcjdcjcbjcbjcbjcbjcbjcbjccjdcjdcjdcjdcjddiddiddhcdhcdgcegc' +
        'dfbdebddbdbacaacYZbVZZTYWPXPMWIHUDCUAAU',
      ),
      register(717.6,
        'ATaYct22ASZXbtxyAPaYbr45ANZbbp23AMXdeo67ALWejo45AMWhlm23AMWill23AMWklk44ANVmmg01AMUiri34AMThym77AMTism//AMTklkyzAMTnrp+/AMTl2w78ALSkzzz0AMTlv301' +
        'ALTkt922ALTlo112AMUkm012ALTjn2//ALTkt634ALTnu456AMTlnz89ALTmp178ALTmp056ALUmq212ALUmnx23ALUkku34ALUnny55ALTjjz34ALTkl034ALTkly34AMTkkx22AMTiq512' +
        'ALSjrz23ALTjoz44ALUlnuzzALUjpzzzAMTipyzzALSjt211ALRkt233ALSjq101ALRjqz11ALRlo555ALRjp3zzALRktzxyALSl31xxAMSjqwvwAMShmyuvAMSgiuuuALRgjvwxALSgjuyy' +
        'BLQfitwxBKQgjtxxBKQhjuwwBLQglvvvALRhmvvwALRgjuwxALQikv23AMRinvxyAOSbtzqrAMSRihyz',
        'AU1tIlGCASz0MkTNARx4PLVHAQx6QOZBAR26SSZ9AR76WWSoAS+7cbQlASA7geUnASE7llWrASLFuwCBATOMx1BOATSN5+DYAUTO/DTUAVRT/BXHAWPI//WJAXQFB86KAXRLc47NAXTMe17Q' +
        'AXUJby7WAXUFcl6aAXVEco+cAXUEZk9gAYTGZt9NAYTIew/FAYUHfq9fAXTGgo6oAXRFiq7oAXQBis8JAWPAhp7PAWQ+gn5YAXQBgl6zAXREfm62AWQCek43AWPEej12AWPEbj13AWPEat57' +
        'AXQDcy4+AXQBeu02AWP8drvtAVO6ZqrrAUM7WpnnAUM9XpmpAUM9XpkoAUK8UlijATJ8RkihATIALkhgATI/LijdATH0GjkXATGp9ilVASGf1glUARFewgjSARFctghRARFcshhRAQFcphhQ' +
        'ARFaoiiRARFYnjgRAQEXnidPAQEWmfbNAPDUmeYMAPCTneWKAPCMogQIAOB2ulEJAL932bCPAE8/vT/O',
        '3AH0AExEEuKErOEoRElSFiTGeUISUITXILaFLdFWZKbbKddJffIdfJffIegIZfKdhIggHihHdgJihGkjGhjHgjHhkHhjHkkGhjHjkGhjHihHnjEnjEkjFjjGhhHlhFnhElhFlhFjgGngFmgF' +
        'kfFieGieGhdHjeGjeGmeFmdFlcGjaGhZHgXHfVIcRKXGMNAJ',
        '3Ag2Cg1Eg1Gg0IgzKgyLgxMgxNgwOgvPgvQguRgtSgtTgsTgrUgqUgqVgpVgoWgnWgmWgmWglXgkXgjXgiXgiXghXfgXffXfeYfZYfUXfSXfSYfUYfUZfUZfTafQafObfNcfLcfKdfJefKef' +
        'LefOdfRcfUbfWbgWbfXcgZcgbcgcdgdegdegdegdegefgefgffgffgfggeggdfgcfgcfgefgfggfggeggeggeggdggagfZgfZffbfgcggdggdggdggeggfggggghgghhgihgihghggfggdgg' +
        'dggeggfgggggihgjhgkigkigkigkigjigiighiggiggighiggigfigfiggighiggiggiggighigiigjigkjgkjgjjgijgiighigiigjigjigjjgjigjigiighighhghhghhgihgjhglhgmig' +
        'nigoigoihoignigmigligkigkigligmigmigjigghgfhgggghggihgjhgkhglhglhgmhgmhhnhhnhhmhhlhglhglhglhhlhhlghkggjggjggjggjggkggmghnghmghlghlghmghmghmghlgh' +
        'kggkfgkfgjfgifgifgifgifgifgjfgjfgifgheghegiegjehjehjehjegjegjegkegkfhmfhmfhnfhnfhmehmehmehldhldhldhkdhkdhjchjchichichibhhbhhbhhbhgahgahgahgZhfZh' +
        'fYhfYheXhdWhcVhbUhaSgZQgXOgVMgTJgQGgNCg',
      ),
    ],
    [ // i
      register(267.2,
        'AUcopkjaZdbROTR0t3mhfrAUcprijcdggUQTSsw/njh0ATdpvfiddgcTPVUov4rlkoATfsvfhghehUNTUgs5vphiATeuvehgdddWOTWar9znfiAUfztehgYbeYOSUWt5yjekAUf0sehfWbeW' +
        'ORUWu84lfkBUfxsdhfXadWNRUWs/4jelBTeyscgeXadVNRUWt/4jelBTgxsehgXkeXPRTRy1xlhiATeyrgigWjeZRRTQqzumkkBUf1rehdVhhXPQQRz5yjgnATf3qgieVibaRRSQotsllkBU' +
        'gupegZVhgWPQOS22xkgmBUfrodfXVheTOPMR2twjhnBTeqocdVWdeRNOMS0qyjjoBTdtodeXVlcSPQMQspvlloBSf4pgiZTfcXRQRNiltqmoBTe2qghZTjcURQPPmntrnoBUexqffXTmdQQQ' +
        'NRpowojkBTdwpcdTTccOOQNTwjxjgoBTdxpfeTTkePQQNUtozoimBUdwqecSVfdPPQNUuk0njpBUfupecRVhcOQPOUtnynioBUgspecQVhdNQPPWvpznjqBUe6pheSUsbOSQRVxw0qkmBUd2' +
        'qhfTUscOTQSWwywpjkBUcyrhfTTocOTRTVyzvnihBUbwrhfUTmcOURUU0xunifBUcxrgfURjcOTRUV0uzlhfAUcvskiYSmbRXTWQrspuncAVdvsjhXSrbPWTVU1zqpmeAUcusjiYRnbQWUUR' +
        'tvqtncAUdvtjkaSmcSXVVRqvrvodAVdwtiiZTqcRXVTTu0rrnfAUdwshiaSqcSXWTStzqrneAVdwshhYTkcRWWTTxwqoleAVdwthjaTqbSXXTTzxpqngAVdytijbTocSXXTT3vpqnfAVdxsh' +
        'iZTicSWWTW1tqnjfAVdxtghYShdSWWTWzsrnieAUdzujmcRleWYZYRstswnhAVdxujkaSmdTYXUU2vqrneAVdxtjjaRodTXXUT2wqrleAVdvujkbSmdTXXUSzurrmeAVdwuilcSleUYXUSxt' +
        'rsneAVdyujlbRmeUYYUSzussmeAVdwuijaSodUXXSSxvrtlfAVdvuikbRneUXXTRuustmeAVdwuijaSmdVXXSSwwtrkfAVdvtgiaUkdWXXSTxusqigAUdvtgiaTmbWXXSRvurqjgAUcvthkb' +
        'RmaWXXSQrtrsleATdzuhlbSnYZYZVPlruwkfAUcvsgiXTiXXXWRRsurqkfATcxshjZShWZXXSPntsqkfATc0sgkZShWaXXTOlsuskfATc5sgkZTgVbYXSOmstrkgATc8sfjaTgUaYXSPnvtq' +
        'jhATc5sfhZUfVZYXRRszuqjhASatzcfYWYUWYXSZ3xxnjkAQXp9bgZWdUYeaUZx8zsopARcm/nsmrvn9wqxo0//+/xAPem9tyqiplnuwsju4/3wx',
        'APvuThFn2T4Qbv98I8Mk6eANvuQc+fuMsDPi01455SojALvxKY3YlBh5EWrvf3sEVgALv2DY0Ug+c2DTpvazo/RfALw8/Z1Tb+a2FUrwWxq7RhALx+8Y0SZ7XzESorNxp2KbAKw97VyOV4Tt' +
        '+MhkFkitBQAJw66UwMT2Qp6Icg/hbn6JAJv75UuKR1Nn4FZd8Waj3DAHuA1UtIPzFl1BUbnQ2dx6AGv+0UtJOsDl0BVbhR5cu5AHvD1VvLP0Eo2EYdhT7gz8AGuM1TuKNtBn0CWbeQ5du5AH' +
        'tU2UvMN2Fp1EWahU7fx/AIsX2VwNN4Jq2FXafZ8hyFAIrY2VwNN4Kp1FWZZb7gwIAHrY0TuKKzFmxBUVUYydqEAFsLxPqFFgAgp6OPQTpSdyAFtDxQrGFf/gp5ONORnOcxAHvE1VxNM2Jn0E' +
        'YXUj2n5HAJx/2Y0QP5Qq4JcdWqAq9NAJx82Y1QP5Qq4JcdVq+r9NAJxB3Z1QP6Rq5KddXs+r9QAJwO3Y1OO5Qo4JccWr9r7OAIvU3X0NN4Pn3IabVq7r5JAIwT2X0NN0Nm0GXabl1q4DAIwu' +
        '2Y1ONyOl0GYbgi1r7EAJwo3Z2QO3Ql2Ibego5s+HAJwk5a3RQ5Sm4Kehes8vCLAJwm4Z3SR3Tl4Kficq+wELAHwp2Y2PPsPj0Idgfi+s+IAHwp2X2PPrPj0IdgiiAr9JAHwr1X1PPnOjzHeg' +
        'ihBp6IAGvr0VzNNmLhwEbcee+j0EAHvn2WzPOuLgyFccfi/k4FAIul3WzQPxLgzHcdgmAl6HAIuj4X0QQ0Mg0IdddpBm8IAHuk3WzQPwLfyHbbZl/k5GAHuj3XzQQwLgzHcbXmAl7GAIug5Y' +
        '1SS3Pi3LfeavFqCMAHvh4Y1SS2Qi3LffbuEqBMAGuo2VxOOpLfvEZccf/hyDAFun1UyNNoKeuDYbYd9fyBAGvn3W0QQrOizIdgajDl6IAGvp2WzPQqMhyHdfaiCk5IAGvp2VyOOpJfwFadZe' +
        '/h2FAGun2VyOOpJfxGbdaf/i3FAGvn3X0QQtMh0JehelDm8JAGvo3X0QQvLh0KehdmDm8JAGvm3X0QQyKh0KdgcnCn8IAHvn3Y0RQ2Jg1LdfcsDo9HAHvn3Y0QQ2Hg0LdfcrCn8IAFvn1WxO' +
        'NuEexHbdXjAk5HAEunxSsIImAWo9SUPW0Xl1AEtmyTvKIrBXqATVQa4at7AFtmzTvKKqDXrCVYVc7bt+AFsmyStJJoBTp/TWTa5Yo7AErmyRrHHm+Qm9PTQW1Tk2AFqjxRrGGn8Ok7OQOVzS' +
        'izAHqJyTsHHs8Ql9OQPX1Wl0AKqA0UtIJv8RnAPRQZ3ap4ALq52UqCFs2Ni9KNRTyWjzAJqsDXlCCq0Kd7HMa+wScsAHwsImUT6+16XpGHZiqASl',
        '4rS4pP4mQ4jQ4jO4lP1lJ0kIzjHhgMaiLikJYiNjmMjkNnkWgjJSkPalNjnPtnMlkSqlRnkUnjThgHhgGkfMlfOogQcdIhgGceHbeHieIgdGkeKfdEffElfMmeOTcMdgGefEcfIbfHbfGegE' +
        'cgJegFhgHhfGbgJRfaejUZgPXhQZhOchKihOshPxcNvFWOAk',
        '/nj/ni/nh/mh/mg/mg/lf/lf/kf/kf/jf/jf/jf/jf/jg/ig/ig9jg7jh6jh4jh3jh2ji2ji1ji1ji0ji0ji0ji0ji0jjziiziiyijvhiohjhgidgibhiZhiaiidijgjkijkijkgikdhjahi' +
        'ZhiaikdjlgjmjknkkojkpjjpjjqkjqmjqnjrnjrljrjiriiqgiqeipaioWinTinSjnTjnWjmbjneknfknhkoklpplqslqulqtlqqkrmjqkjpljookoqkorkpqkppjpojpojpnipmiomiomio' +
        'nioninlhnjhlhglggkggjhgjhgjigjigjjgjkfjkfjkfjlfjmfinfjngjogiogjmgijfifeicehbegdffffghgghgggggefgcfgbfgaffaffbfedfegfehfeifeieeheeheegeeheehffjfe' +
        'kfekfeieeheegedfedefdefdffdhgdigdkgdlgdnfdofdofdmfdiedeedZedTdcSebUfbZfbdgbfgcggcfgcefcdfdcfccfccfccfccgccfcbfcbfcbfcbfcbfccgcdgdegdegedgecgecge' +
        'cgecgedgedgeegefgeggdhgdigdigdigehgehgfggffgfdggbggXgfTgeRgeRgeTgfWhfbigeifgigeigchhZhhYhhYghYhhXhhYhhYhhYhhZhhahhahhbhgchgehgfhgghfjhflhengeqgd' +
        'sgctfcvebwdaxcZyaYyYXxWVvUTqRQlONbJLREI',
      ),
      register(532.0,
        'Aykbherh3jiAcaVjfok/6yAcYQjavq/1yAfYNhUkj86yAfYOhUkl+34AZZQmVjj/zuAXZQlWih82uAWXQiWii2+zAWXPeThhz3rBjVLhRYj3ulAeXNfTWo4uqAiVMhUZo2xlAjWOmTal2ukA' +
        'uUOmTfo6sjAfTOhSdn/pgAcSOhRco7peAiSNiTcp0peAiSOiRcr/reAzSNjTe60ugAvSNmVg+4xhAtRNjUg50tfAfROhTg91qeAqSOhTf/6rgAiROfUj15shAdQPgWl03riAmRPiYh58riAl' +
        'RQgWfw/tfAfRPeUjs/peAeQOfVpq4pfAgQOfWqp0qgAjQOgXku0rfAfPPgXnvxtfAdPPgX8usqgAaPPkXgvovgAaPOjYh0oseAaPOkWdylsdAaOOmXgzmshAaONlWjxktjAaOOlVb5rtiAZN' +
        'NmVb2qvnAaONnVe2xvqAdONnXmwltxAjOOkXd1ksuAnOOpYd0huwAcOOpSZ2qusAeOOrTb4luuAhPOsUd1ku0AiOOuVc0gw3AgOOsVd3hwuAeOOpWd2ixpAiPPpWd3fyqAiPPoXf5fzpAiRP' +
        'kWf3k0tAiRPkWf5qztAgSQlUZ/vyrAfRPoVe4vwsAhRPmUe5wvvAlRPkTb5xv6AhSQjSYy3v8AdRRhSXvzuuAcRRiTWuswvAXRRhYe7o0/Afibuao3u//AZdStfhz895',
        'AL8LMM6KU4mAN9LON8KUToAT/MTOFRgFYAWANVQMWm0fAXANYSQatvwAW/NaQRbKqzAV9LYNPZKmwAU9IXMNWFdpAUAFVORXEhtATFFQUXnDn2AFIJOZcvGrAAEKLPdgzNzHAFKLSeiyP3IA' +
        'UJIZciuUzBAaHEZXeoSr1AaHDWUZlMlxAaHDWVZlNmyAaHDXWalenyAYJEZYeplo1AQKFbbj8kt7AXKFbbk4kt6AaKFbbijnq1AbLGcdiMpu5AaLGbdjHjs5AZLGabjGiq3ATMGbdlCcu9Aa' +
        'MGbdjqTu7AbLGabdQXo0AaLFZZVKckvAaLEZYSIckuAcKEaZXIglvAbJDZYfDgjsAaICXXlBeepAZHBXWj9cblAYHCZWd/dckAYHCZWb+ccjAXHCWUa5XZhAXHCVTY4WYgAWGCTSW5VXfAWF' +
        'BSPU2QVdAXFAPPU0DUcAZFBMRZ3/WeAdGBJSa39bjAdGBJRZz8dtAZFAOORw3ZAAaFAPORz0ZIAbGBMQU21bOAbGCORX31cNAZGCUQW1yaGAYGCVOUyxZCAWGCOOU01cFATGDLPX46hMARHE' +
        'LRZ9/lUASHFNTaABpaAUHFPTZFDoZAYIGWUbNLqbAZIHXWbSPqeAaIGWVaYSpgAaIFXTXbgnQAZIFYRUZqmHAWHEYOPWpi9ATGFbPNZnX8ASGLbQJblTIAx2UcPkUhsN',
        'jAKhRHeVFdXFfYEjYEnYEnaEmbEYfKMkIQjLSjLbgHgeFieEffGeeGaeHZfIcfHgeEeeFgeEieEZhHffEieEjeEgeEffEhfGifFmgEmgEmgGmfFmgGmhGphGnhEjgEhfFghFmhEkhEjiEijE' +
        'kkEmkEjkEilEfnEeqEdpFdqFcoFcnGdlFhgEkcFmWHkAKJAN',
        'jHYjLZiOZhQahSagUbgVbfXceYceZdeZddaeeaeeaeeaefaffbegbehbeibejbdkbdlbdmbdnbdnbdnbdncdncencencencfmdgkdhiejdfkYgkRgjNiiMihMjhOjhQjhRjhQiiOihOihQig' +
        'SigTigVhgYhgbggdfgdfhefhgfhiehjeijeiifiifihfifgifgifgifgiefhefhefhefhcfhafhafgZfgZfgZfgZfgafgafgcfgefgffggfggfgffgefgefgefgffggfggfggffhffjffjff' +
        'ifegfedgeageZgeZhebgedgefgehffiffifgifgjffkfgkfgjfgiffiffhffgfgfffeffffffffgffhffhffhffhffhffiffiffjgfkgflgfmgflgflgfmgfmgfmggmggmggmggnghnghmgh' +
        'mggmggnggnghmghmghmggmhhmhhlhgmhgnhhphhphiphiohinhhnhhmhhlhhkghigghgghgghgghgghggghgghfhhgkhhmhimhimhilhilhhkhhjhhjhgjhgjigjigiigiigiigjigjjgkjg' +
        'kjgkjgljgmjgmjgmjgljgkjfjjfjjfjjfikfikfhkfhkfglffleeleemeemeeneeneeneenednecnecnednednedmedmfcmfcmfclfclfclfclfckfckfdjfejfeigfigghghggiggjfgkeg' +
        'ldflcfmbfmZfmYemWemUdlSdkPcfMcaIbSDaKAZ',
      ),
      register(716.0,
        'Ajajiv11AXYdck//AUbabm//ASbcco//ARcedr+/AQbeeq/+AQeggu//AQfimw8/AQlgrr59ARajmn7/ASShiiy8ASRhjlz8ASSlkp/8ASTjqq1/ASUkxtt/ARUjuvz/ARUipu2/AQWj20u/' +
        'AQWln019AQXmly49ARZlnru3ARTlrwu1ARZnnrtzARcijonvARZpmuv3ARbrjtt0ASZplrnvASbqjus1ARfnhvt2ARqijxssARcikxsoARdgmwurAQeniz2yAQcqh10wAPbkev2uAPgofw1x' +
        'APbles0uAQenju0rAQbngszrAQZojv0tARWmmy8vASWsk0/xARVnmy9wAQVkl15yAQVllz4vARWpky7yARVpny7wAQYppu3tARWumv2sARVpnv7tARVqps3sARWtpv6rARWuot8qARYsow8q' +
        'ATWsov/qATVunt6oATVupy6oASVupt5pARVvqq3qAQWvmn3wAQYurpyuAQUrnm+zAaRhty/xAffhcsvv',
        'ASzOcgEwASyNceL0ATxMadwhATvMadzfATtNceFgATtNdgJhATuMdiNkATyIemNuATFGvwPvATWNy4BsASYT18HrASaU5AKuATaS9EE4AUaR/EA/AUaR8C/JAUYR+C7EAVYRDF15AVZSxB3g' +
        'AVbVt99jAVcSu7CjAUdIy6HlAUeMw6IqAUdKy5EjAUdE15DhAUdFy4BhAVdIx3DhAVdJy5GfAVeLv4DeAVgIu4+XAUUDw27TAUQD03+WAVQEz5AWAWWIq7+YAWXQr88ZAWYYr88cAXYVq86c' +
        'AXXTq94aAWWPq92YAWWQp92ZAXWSp+3aAWXTr+5dAWYSu+9cAWYWtB6eAWYYpB0hAWXWoA1fAVWTo70XAVVQo6tTAVVIp6qQAUTEo5oOAUSGn5lMAURGp7jLAUQCp6hKAUQ+o5fIAUQ5p3eH' +
        'ATP4o1eFATO5mzdDATN7m0cCATO/m1dBAUO/s5eCAVP+0+fGAVPC4AfKAVLG6EeLAVGCyHiMATDDqDmM',
        'wAJsDGuNExQE0RE1REzREvTErVEjXHTSHSTHWTJZYKaZLbaKeaJgdIifIfgJYgJVdIZfKYfJbgKchKYeJdgKhiIeiJXeJbfKhgIfgIjfHkfHlfGlgGngFmhGkgHhhIihHogFohFihHkhHphF' +
        'lhGnhFohFniFmhGmiGkhGkgHkfGnfGrfEweEybEwXEsLGhAL',
        'xAgvDgtHgsJgsMgsOgtQgtRguSguTgvUgwVgxVgyVgzVgzWg0Wg1Wh1Wg1Wg1Wg1Wg0Wg0WgzXgyXgxXgwXgvYguYgtYgsYgrZgoZgnZgmagjZgeZgYYgUXgTWgTWgUWgTXgSXgRXhSXhUXh' +
        'WYgYZgZagZagZbgZbgabgabgacgbcgbcgbcgbcgbcgccgdcgecgfdggdggeggeggeggfghfgiggiggigghggfggeggcggaggYfgWfgVegVegVegWegXegYfgZfgYgfXgfXgfYgfZgfagfbgf' +
        'bgfbgfcgfcgfchfbhfYhfXgfYgfaffcgfcgfdgfehffhgghfhhgiigiiggigehfahfYgfXgfXffYfgZffafgbgfdggfggggghggggggggfggfgggfghfgjfgjggkgglggkggkggjggjfgkfg' +
        'lgglgglgglgglggmggmggnggnggmggmggmggmgglgglgglggkggjggigghhghhgghghhgihgihgkhgmggnggoggpghphgohgohgnhglhgkhgihgihgiggjggkhglhgnhgohgphgphgohgmhg' +
        'lhgkhglhgmhgnhgnhgohgohgohgohgnhgnhgnhgmhglhglhgmhgmhgnhgnigmiglhgkhgjhgkhglhglhgkhgkggkggkggkgglgglggmggmfgnfgofgpfgqfgrfgsfgufgvfgwegxegxegydg' +
        'ydgycgybhxahwZhwYhuWhtUhsShqPhnNhkJhhEh',
      ),
    ],
    [ // o
      register(266.4,
        'AQaq8y986332frqx//4xu6DFIb03259x/6v106//////EFGbww02+t7yqty1//////EEGfzpvryiptimpo////4+EEGewlspxjmuinpm////56FEFesgqmtqmuhfle3+/43yEFGbpfpnqymq' +
        'fYigz//061EFGZpgpor3jpgXhiv//523EFGcogppr1hpgVgit//6y2EFGplhprsqaneUjlt0/5v6EFHbjgqrrmXneUkjkv//pwEEHcigruqkWndVhfjy/+mwEFHrhgttolVocUecn8/3sxDF' +
        'IjhgrrowZiXUaZy//zsxDEImhgsqowVjZUaZt/9zszDEJohhxsomUmaUeck6/2szDFJxhhxrpoTkZUdbm8/1u1DFJphixrpqThZVcaq//zs0DFJnghxrosThXUbas//zv1DFJfhftopwVfWU' +
        'cbx//vt3DFJggguppyThXUbaw//wt2DEJdgcqlojYcRUcY//3p00DEJbgdplomYdTTcX5/3tu0DFKhfgurnrUkYTbas/6zr2DFKkgguqroTlZXccm++2p5DFKlghuqrpTlZWcbq/5zr4CFKh' +
        'ghuqrtVjYUcbx/3ys2CFLeggspsxWhVUca7/1uu3DEKehcnlueXcNXhh3/3i12DFLcfhsnpwUkWTba6/zys2CFMZfgrmpuYfTSbb+/4wr4CFMbfhsnpxUjWTca5/1yq4CFMjfhtpqrTmYTed' +
        '4/2zp5CFMkfhuoqqTmZTed5/40p5CFMkfhuppsSmYTed6/3zq6CFLgfhtpptTlZTed9/5zp4CFLeffsoqwZkaTdd6/50r6CFLffftpprZlaUed8/6zr6CFLdfftoqtalZUdc8/3zu7CFLheg' +
        'tpqpUnYUfd9/5yr5CFMdfguprsUmYUed6/4yr6CFMffgtprpSnYTfe6/5xp5CFMffgspttVkXUfiz/71n9CFMefhuprqTnYUgg4+5xq5CFMffgtorsUnXTggz+6zr5CGMcehvpqsTlXVfe9+' +
        '5ys6CFMaehvoruUlWUec3/3xu4CFMcehuoqrSmXTfdw/4yv7CFLbehvpqsTjXUec0/3xv7CFMZeguoquTkWUdb0+2xw4CFLcegtnquSmWTedu/4zw5CFLXfesmpoTdUWeb/41pz0DFLWedsl' +
        'orTdSWdZ+z1pz1DFLWefsmqpVgTUda153vx2DFMYdgsnpkamUTcYv/7ww6CFMXehsnpkbmVTdYv/9wv6CFMXehtoqlamVTcYv/8xv6CFMWegtnqlamUTcYw/9yw6CFLWeguoqlalUTcYw//y' +
        'u4CFLVefuoqmZlTTcYw/+zv6DFKUfevssnZrWUcZt//3u8CGKOphpu/yXmlesvy/7/x/BJfR245511fusr201///+8APXWmot9y+/ksrmzx690/6',
        'ATbb+siP5jpZ+f8v/wG5yRAScb77hIGozOcbwqDfvJsZAScc7SmDVuzMaausCYedwzARcZBcrDZx1Ofe0xFSafz7ASdWIfvFZ36Tnq8BJka8GRASeVLhyGY6AcxzBMHkICSYATfULixGY7Df' +
        '1z+MAeIEDVASfVKivEX1Ef0y8L+YXE+PASfWLiwGa5Ih22APC/aIFTAShQKjwIh/Mg36HbX0iPQiARgKHgrHh9IYz3FaTqAPNeAQfIFepIi8GVx0FZNc1RGWAQgKHizVrAOpBBVmVd8gPtAS' +
        'ipLp/h0Ld8RQizonF44PARjpMpCj2Pl8TTl3u4J66QAQiaKl8eyKlwLNgzo1IxtEAPieIi6bvHitGJbujuCqn9ARjtKl+fyJmzMOhznwIwwHASkvMoCi1Lp5SSm4t0K34QATlwNrGm4eqAXX' +
        'q80HK+AZAUlxOrHn4lpBYYq704q/AcAUlwOrIn5nnCXYq3ywnA+eATluMoFl2ij9SVkyvgf41UASktLnBi2Tk5RXk2uNm13TAQkmJj7d0MiyMTfzoHktsGAQkoJj7czMhyLTewmBeqrFARkw' +
        'LnBi2Rj8SZl2q/h02VARlzNpFk5imBSaq533j09dARlxNnEi2jk/NUnwJlfw7cARlyLnDi2hjAPWlx3nav3WASm1NrIn7jrIbfu7JvlDGmARm1NrIn8ZtHbhw+F3oBFlAQmxMnCj5Ur9Vdp6' +
        '52i4/ZAPltLl/h3Sq4Ral210dz5UAPluLm/h3Sp5Ral21zd06VAQmxMoDk5Wp/Udp5Gog5/cARmzNrFm6dnDWis7Qfi+EiARmyNrFm6dkCTjr7Oai+DiARmyNrFm7elCTks7M0i+DjARmxNp' +
        'Ck6bmASir8I4h7CgAQmyNqCl7brBUit/L3j8DjAQmwNo/j6Zu7Sfr/I7i7CiAOlqKk6e0UtuJWd2t5WtvSAPlrKl6e1UsyKWg20yWuzRAPlsLm8g3Xt2NXj510Zx2VAQmxMpBj6btBSbq96y' +
        'f47gARnyOsEm8euGWfvC94k9BoARnxNrDl7etEWfuB77j9ClASnyNsEl8fvFWgvC77k+CnASoyNtEm9hxGYhxD9/mADrASowNsDl9jyHXfuB6zlC/oAToyOuJpBpxLYhxA7mqDDxASnxNsIo' +
        '+lsIUdt75dk89nASnyMrGm9hrGVbs65mj68lARmyLqDl7eoEVas64yi37kAQmyLqCk5emBVZr644f26gARmyLqCk5dnBUYr532g26fARmxLqCl5cnCUYq43yf15dARmxLqCl4bmBSWo21kcz' +
        '3bASlwLpAk3ZkARTkzxeXwzWASlsJn3h0Xf+OPgwsgRqtMATknEjnH0cbUJJbumoZmsMASki9gkF6kdW8DPltgbiqaAUdiifwDrjhi2MPfQXXObO',
        '3AS3NN3YI3cJ3dI3eLydJpbKjbFdfETgHTjGblHnlJkjIWkKZjJeiEgiEljIiiF0kGviJdhGUiHYiJfiEogL3iJieHmgJgfEbgHYgJagHehEihEhiEihEcgFhfEbeIUfIaeHYeKfcEiaEcbG' +
        'gbEhbEabJucIwaFpZLhaEiaEiaEjaFlZHlYJgXNWTSIATIAV',
        '/GY/KY/NY/QY/TZ/VZ/XZ/Ya/aa/ba/ba/cb/cb/db/db/eb/eb/eb/ec/ec+ec7ec4ec1ecyecwectecrdcpdcndclddkddjddhdefeedffdffcgfbgfXgeTgfQgfPhfQifSieUieWieYjf' +
        'bjffkgikglkgnjgojhojhnjhkihgihcihYihWigUjgUjgWigZigcigdiheigeiheihfihfihgihhihkihlihlihjhhhhhghhiihniisiixik0jl1im1jmzimvikphjjhjggidhhZhgXhfVhf' +
        'UifUhfUhfWhfYhfahfchfehffhgfhgghgiggoghwgj4hl+hn/hn7hmzhkpgjifigfiigikgilgilgikgiifigfieficgibghaghaghaghZghYggXggYggZggaggbggcggdggeggghfhhfihe' +
        'ihehhefhefhdhhdihdjhdjhdihdggeegecgecgedgfegfggfhgfiffhfffffbfgWffTffSfeUfeXffZffaffaffZffYffYffYfgZfgbegdegfeggdfhdfhcfhcghcgfcgdcgcdgcdhcdhedg' +
        'gdghdgicgicggcgecgbchZchadhddhidhpdhudixdjydjxckwckuckscjrbjpcjncilcijchhchgchgchhchhchichichichichichjchjchjchjbhkbhkbhlbhlbhlbhlbhlahkahjagiag' +
        'gZfeYfbYeZWdVVdRUbNSaJQZFNYAKXAHWACSAAO',
      ),
      register(533.6,
        'Ah/wzu6w/wxCFbx2po2//8DDZs5ler//2CFYr5mhx//6BGXq/kkw//6CFYs/kmv/+7CEZy8jku///CFZv9kku///BGay2lhv/87CFZttrlu///CFYsyqmx///CFYrwtmw9/6DDauuuix3/7D' +
        'DYp21px6//DEYmo20z///ECaqu0v26+/ECauyzx1z//EDaqrypv3/3DDZov0nu661EDasq4324//ECat09t02//ECat/9tyz+/DDas19ow277EDbtu4t14//DDasp2v26//DDawq4u53//ED' +
        'bvr/syz//DDatz9qy49/DDbsr142y99DDavp6pxx/6DDYrx0uzx75DDZs0xpux//DDZs52ty1//DEZrvvryz/6DDarqutzz//DDarrvrzx//DDZruttxw//BGYqxspyw//BGZsuvrzw+/BGZ' +
        'rtur0t/9DDarsyo/y//DDYqrwm/x/+DDZquxo/x//DDZrqwm9v/7DDZrrym+w//DDarryo/v//DDbssym/t/5DDatqtm+r/4DDbssum/r//DDcsqvm/s+4DDcsqwp/s/5DDcuuts+r/7CEdv' +
        'svw/u/2CEewuxx/w/5DDdtnvy/y+2CEcsnxy/5/6CEcuov4/6/3CEctpyz/4/yCEdsqwx/0+yCEdsnyx/3/2CEetqyx/3/4CEftp2y/7/5CEjvn20/5//ECr/n29/546',
        'A+ClHDUKTkHA+CnJDQFXtMA/BpICNFZHPAACvHDSJjLbA+E3GFdRhPjA8G6IJlVkXnA7H7MNqcxynA8H5OOtf2wwA9F0MNsg2t4A/DxKMrh1s4A/CzMNum7v8A/ByMOro7wzAABzHNnj4RuA' +
        'EG6iOmh3KpAFI7hQge9OmAEG4RKYcEPoAEF2MKdhGR1AFH5TSnoQi+AFH5UQprXh/AEG3LLurXZAAEF3KWxsYXEAEE3RgxuZbCAEE3WVwwciHAEE0MNvwbfIAEFyLMzycgEADEwFD1yZZRAD' +
        'EwCKyvXUZAEE0DTwwYVwAEE1GF3xbWsAEE0FD4yZVjAEE1LUxtVVrAEE1VXssVW5AFD1VXpsVWZAFC1UUmpTObAEC0RSmoRPjAEBzQQmnPNlAFC1SRnnRSgAGD2WVtrZjYAHD2TWvtcgPAHD' +
        '1QVvpYmNAGD1OTtlIVHAGE2MQojBV6AHE2LQnkBSsAIE2OSqmEPaAIE2PTrnGSMAID1PSroHRdAIE1RTrpIKeAKE2VUsrKJjAJD2UUstKIkAJD1SVuuKHdAJD1RWstJDbAKE3WXsuNEcALF3' +
        'WZwyTHcAJD1VZz1TIcAF/yRVwzN9UAD9wLStxLyQAC+vKRqvJxSAEAyLUqwK5UAFB1NXqxN+XAFC0LXrzPFYAFCzKXrzPHXAHF0PXu1UDUAKK0UVy7jLUA7P0ZU2/ef2',
        'lALiPHdSGWOINNKJOIIPILPJQNJZTFUVHYXFgeEdhEagEkoEmqFekEagEeiEhmEgkEfjEgiEdgEghEggEcdEecEfcEedEdcEfcEfcEieEhcEgdEbWEdVEgXElfEmgFnhFlgElhEmiFlhEigE' +
        'jjEkjEmlEihEgeEhfEojGqiHphHnhFmgEmgElgElcFjPGiAJ',
        'lIdkLdjNeiPehRegTefUeeVedVebVeZVeYVeVVeTVeRUdPUdNUdLUdKUdJUdJUdIUdIUdIUdIUdJUdJUdKUdLUdMUdNUdPUdQUdVUcYVdYWeYXeYYeXYdWYdUYdTZdUZdWZdYaeYaeabeecf' +
        'gegfghdghdggdhgdhgdhgbggagfcgffhghjhjlhlmimnimnimnikmijmigkiejhcihahgahgaggchgdhheiheiheihgihhjihkigkifjifjhfjhfjhfjhejhfjhgjhhjhgihfihfiheihehh' +
        'dhhdhgeggfhhfhhghhgghgghgghgghfghefgcegbdgcdfcdgddgedgeegedgfegfegeegeegeegeegeegeegddgddfddfedffegfegfegfegfeggegheghfghegheghegheghegheghegheg' +
        'gegfdfdcecadaZcaYbbYbcYbdZcdZcdZceZcgadicejdfkeglfglfglgglggmggmhgnhgnhhmhgmhglhglggkggkggkggkggkhgkhgkhglhgmigmihmihmihlhgkggjggigfigfihgjhgjig' +
        'jigjigihgjigjigkihljhljhljhljhljhjigihghgfggfgffgffgfegfegfehffigfkgfmhfoigpigqigqifqhfqhfqhfphfphfohfohfnhfnhfnhfmgfmgfmgfmgfmgfmgfmgfmgflgflgf' +
        'lfflfflefldfkcfkbfkZfjXfjVfjTeiQeiMehIe',
      ),
      register(713.2,
        'Agrnn75+AOcaa41/AMbab/8/ALbcb/y/AKcec/w/AKcje/v/BIahl93/BIZhhyr/BIZifys+BHbncxs/BGbohyr/BGargyr/BGavh4u/BFazh6t/BGayj6v/BGZvi6w/BGYxi8v/BGYwk8x/' +
        'CEWxl3x/CEVxj8w/CEVyo7z/CEW0n60/CFWzk61/CFW0l71/CFVxl6y/CFW5m34/CFUvk1z/CFUyk3z/CFVyj2y/CFVzl30/CFUwl3z/CFVyk22/CFVyl21/CFW1l21/CFVzl43/CFVyp52/' +
        'CFVxn32/CFVws54/CFVyoz5/CFV0nx3/CFVvmy4/CFVzlw6/CEW1lv7/CEVyku//CEVzlt8/CFV1nt7/CFW5mt7/CFW+lu6/CFW4nu9/CFW9nu6/CFW4ot88CFW0mr/7CFWxpp97CFXzop/8' +
        'CFX2oq87BGYzoq/+BGazpr//BGazmp9/BGb1nq//BHcymo+/BIc0mp4/BIcrns5/AKcmt77/AOgmr/3/',
        'A73CTUlVA85DTSqBA87ETN0JA98FVM1JA89FYa3EA79Fah6+A6+Hl0MAA7BKz2YUA9CO23XWA/DS48YbABFV+AbeACGYBDciADFY/FamADEZ/HaOADFZ/GeRADFYAHhMADFWAIiDAEFV/Gg5' +
        'AFGT/Gd/AFGVAHeDAGHVCHgFAGHXCIfKAFGWBIdOAFGT/HcLAFFR+HaIAGHSAGWLAGHVDHcNAFGV/JbLAFFU/JZMAFFS/JYQAFFRAJXPAEFPAIUPAEEOBIPQAEEQALSPAEEPBMVQAEFNCMVR' +
        'AEFQAMXSAEFQ/MVUAEEP/MPUAEEP+KLUADEO9JJSADDP+IJQAEESAJMQAFFSAJLPAFFRBJKQAFFQCKMOAEEOBKKOAEDMBJHUAEDLBIFTADCK/GCQADCM/FBRACDN/EBRACDO+D9PABDP8D5N' +
        'ABCR8D5PABCT9D9QABDU+E+PAACW/GEQAADaAIIUAADaAKMXAAEYALQdA/EW9KMdA9DR5GzZA6BQH/rg',
        'wAItDHrJFoMHhNKYMKSMHRKGTKHgQLYWKaYMgcMkdKheMgeMhdLefNfhOkjLhkMijMhiMeiNjhLeiObjNjiLkiKiiLijMeiNehOigLfgNfgNfeNeeOgfMhgMcfOefOigLjiLljKhiMhhMjiL' +
        'jiLghNgfMkgKecNdaOkcKgYMfXNeWNeVNfSMgPLfLLbBLUAI',
        'wCavEauHatJatLasNasOarParQaqRbpRboSbnSbmSblTbjTbhTbfTbdTbaTbYTbWTbUTbTTbSSbRSbRScRScRScRScRScSScTScWScaTdeUdgWdgYdeZebZdYaeWaeVbeXbeabedbffcffdf' +
        'gdfhefiefkefkefjefiefhffgffgfffffgffgfffffffffffhffiffiffggfegfdgfcggdggfhhghhiihjiikiijjhjjhijhhjhijhiihiihiihiihhihhighiggiggigfigeigeigehgghg' +
        'jhgjighigfigeigdjhbjhajhbiheihghhihhjihjigjigjigkigligkigjigiigiigiigiighiggigfigeigehgehgdhgdhgehgggghggiggiggigghgggggfggeggeggfggfggfggffgffg' +
        'ffgefgdfgefgefgffgffgffgggghgghgghgghgggggfggdggcggcggdfgdfgefgfggfgghghighjhhjihjihjihkihlihlihlihkihjihhihhhgghgghghhghhgihgjihjihjihiigihgihg' +
        'ihgihghhgghgghgfggfggfgggggiggkggkggkggjggifghegedgcdgbcgbcgdcggcgjdgkdgkdgjdgicfhcfgbffbffbffafeafeafeaeeaeeZedZedZedZeeYeeYeeYeeXdeXdfWdfWdfVd' +
        'fVdfUcfTcfScfRceQcdPbcNbbLbZJbYGbWEaUAa',
      ),
    ],
    [ // u
      register(267.6,
        'AVjblktywxu03/qz1856z4BKTi03/////////8//////BJLjy09///////////////BKL1rnvw1z0/z0nrw/////BKL4plwx10w7vvjrw/////BLK0pmzy00u6vvjrt/////BLJxpn10zzu1' +
        'wtfqu/////BMJyqo1zz0w1wterv/////BMIxqo1y03w1wtery///+/BKJ0qmxy0yv2wuftw/////BLI4pnyzyys0usdt0////8BNHvpp20yutwsmeo1///2vBNHvpp2zzxuytnfp5///4xBM' +
        'I9qoz023s2vtgsz///8/BNIzrp1136u4xuiu2/////BOHtsr1y3xz0wrkx//9/+6BNGuso0x3ryxvmqy//++/yBNHtpq1y3wy0vqmx////93BOJ1qp2y2yw2vsoz//////CNFvql0w0pvvug' +
        'sy//+9/9BNHrpl0vynuuuhrv/////vBNGonkzwzksusfrw///+/vBNImol1yxjwxukos//7++uBNKlnn2zyhwyulmx//7/9vBOKloo0yyiyzummw//9/8wBOKhnlyuxivwsgrt4/58/sAOMh' +
        'mo0wyi10sklv+/4+8wAOMhnp0wzgzytjru9/789uBOMhnq0wzhzztlku+/5/8xBOLinp1xzj00umlu//5//zBOMhnq1w0h00tkkt//5/+xAOMknr2yziw2smjr//699zAPLkor2y0j11tmkt' +
        '//7//yBOLgop0w0iwytipr//79/wBOJfnoytzjtxsfop9/89/uBOLhns1w0kwzsmhr//6+/0BPKhnt0w1kxytjmu//7//xBOIfosztzltwrfpp497+/uBPJhou1w1mwytjlt7/7//xBPKjnv' +
        '2x0oy1smjs9/7//0BQKiov2w1oy0slku6/6//yBPJiov2w0oxytlku6/7//yBPJiov1x0oy0tmju7/6//xBPJjpv2x0px0tmjs8/7//zBPIjou2w1myztkmr7/8//xBPJlou3xzny0snip//' +
        '7//0BQJiov3x0pyztlls7/8//xBPJgnt0vvpyxsilu7/+//vBPKmos3xsuy0tlkx//+//0BPKlnr4xssz0slmy9/9//xBPKonr3xtty0tknx//8//0BPKlnr3ytuz0sjmy+/8//xBPJkns3x' +
        'uszzrhox8/6//uBPJnnt4zwwz2slnx//8+/2BPHkos3yxp00vks0//+//3BOHlos3zyp01vlqz//+//7BOHlot3zys05unov/////9BOHnnr21zs14uqnu//////BNIroo00zk22vupw79//' +
        '//BMKqooz0zky0utpx5/////BMLsonz1zlvytunx7/////BMMnpo236qv4y0q8//////AWPl20449x9/62////////ASSg8q6751////67//////',
        'AHYT8YQVy7b6LghtbBCyyfAHaO0dWK0ae89hcll7HtVtAFdM5WkDToFSxGYelvRdX3AEfKDbnEXsMg1NbfotfTa2AEgkGcpGc0Rn8Thku3/Rb8AEglHdsKi6UvAYnr08/VzRAFgoIfwOl7Vz' +
        'Edqv26Ba4VAGgqKi0Rn7Y3Ihrx43Ff9bAGhpKizRo9a3Kiry5uHg+dAEgdGetLj9UnDZnt3+/a8oADfjEbrJgzOe6HSnrBl5NpAGfuKk4Yvib9Stn346c0JlAGgsMl4Zwhc8Rsn256ZyGlAE' +
        'fkJhuQrPXyJkix0lRi7gAEffHfsOmNTvDecqpYMW1WAGfjLm2WqYa8NphylYY2BgAIgiNp6YsUf9Pqj2oRX1BgAGhjLl2UqTb6Jngym3Tr9eAFhmKk1TqOZ5GodwkcOX1bAIgsOo/awOi/Ss' +
        'm5kQa47gAJgwOnAbwMh9Rqn6iBW0FhAJhyNl/bwMf6Qon8f5X0MlAIi0NmBezRg8TtrAg2d0IuAIl4NoEj4ZjBa2wJp9k7UAAJn5OqIn6coGe71Py6qEXFAJo4PqKp6ZuKf83Q1ysGPEAJo4' +
        'OpIo6ZtKd71QzupDVFAJp5PqKr+cwPjA6X4tvOgQAJp5QqKr/cxQkB9X3rwMkSAIp5QpKr+cvPjB9V1qvJkRAIq4PpJq9brOi/8TyktGkQAIq3OnGo8bnKg98RvmsEjNAIq4PpIq9asNiA9U' +
        'x2uIjPAKq4RsNuCa0RoEAZ4rzQjXAKp3RsNuCZ0QoDCW5nzOUWAJp3PqKrAayPmC/V06yKjUAJp4RrNuCc2TpGBZ8z1RmaAKp3StOvDd4VsHGb9s2WhbAJp3StMuDe3VsIFc+o2WucAJq4Rs' +
        'MuEf3WuKHeCT5VyfAJq5SuNxGh6ZwNJhGO8Y2kAKq5TuNxGi7axOJiGN9c5lAJq4SuNxFh6ZwNJiFN8Z4kAJq5TuMxFi6ZwNKjFS8Z3lAKq5TuNxFk6ayOLlFV+d4mAJq4TsLvEi3XwLLjDS' +
        '8X1iAJp4SsMvEe3VuJHh/U4VzfAKq4SsNvDc2VtIEg9U2UyfAIp3QoIrAWxQoCAb4HxLrXAIo3PmGp+TuMk98X1CuGjQAHo2OlEo+StKj87V1CuFiOAIo3QmHr+VvNl+7Y4ExJkQAIn3RpKt' +
        'AZyRoC9c9J1PqUAIn2RpJtAZ0QoDAdAN2QsWAJl2RrKs/b0RoE/d/M3SrWAJj2QqKr+bzQnD+Z7K4QmUAIk1PoGq8ZwMkB+X2J2LiOAHl0OkBn6RsDh/9WMH0HgIAGlvMh8h0Oh6a32SK/y+' +
        'UBAFlqJe4btMYyRotJA4tzF5AEljGb0VoKSqJflB2vpo5oADiUBYqNgEHgBSV2pmm+xYAEgUAbnWWGBb+LOhcS1DhSA8btDxmiHH5cXKmPMhWAYP',
        'IAZKFOOUJPYFRcGVdGZfEcfEdgEMeFReIhiFfiEQiFUiFhjFpiEdgFYiFzkFxiE2kHqhEjgGihFwhEhdElgFheFgfEeeEZfEdgEmfFtgEcdEjgGsfEheFcfEggEgfEefEdgEhhEZfEfiEheF' +
        'YfEZgEWgEahEehEafEjdGhcFebEYbFSaGPZFRYGXVKeHNhAT',
        'AAZAFaEKbHNcJPdLSdMUdNWdNXdOZdOaeOaePbePceQceQdeRdeRdeSefUefVefWffXffYfgZfgafgbfgbggcghcghdghdghdghcghYfhTfhMfgGeeEeeJegRfhYgidhjghjghjghjfhkfhk' +
        'ehkchjYhjUhiQhhOhhOhgRhgUhhYihciifiihijkijmijoikphkqhkohjjhjdgiXghSggThfYiggihqjixjkzjlyimvikvijxik0ik3jl3jl2jk0jkyijuhjqhioghlggkggjggjgfigfihf' +
        'ihflhfphfthfvhgvggrgflfehfegfdhgdjgelgelgekffiffhffgffffffffgffhffhffgffefgcffbffaffZgfZgfagebgfdgfggfjgflgfmgfoggqggsghtghsghofhifgcegbffdgffgf' +
        'jggoghrgitgjsfjqfjnfikfihfhefgdfgcfgcggcggdgfeggggghgghfghfggfggfgffgfggeggdggdggdggdggdggehhfhhhhhihihhheghZghWggXggahgfhgjhglhgkgghfgeffbffYfe' +
        'YgeXgeYgdYgdZhdZgeYgeWgeWgeWheXheZheahebhfchfdhfehgehgdggbgfagfbfgefghfhjehkeijeijejhdigdigdjfdiddicdibdiZdhYdhWchVchTcgScgRcgQcfQcfPbfPbePbeQbe' +
        'RadSadUZdVYdXXcYWcaVccTceRchOciLchIagEZ',
      ),
      register(531.2,
        'Abn3/3//z41BGdvw84w///CFgzy7+z/8/CEg1258w///DDh2462z/9/CEh2/020///CEh1/z+3/9/CFh19x/3+9/BGhy3x647//BJdxy0053//CFdusxy1z+/BJartv0xw38BHatw170x8/B' +
        'Gbsv133x9/CFbuw727v/9BGbsv504t86BGbt15z4t8/BKZq3yx0t3/BIZrwxuyr8/BGZrxv17v//CFasvyv/v//BGZsvvv5r9/BIaqwuv9u88CFctuyz/x//BJZq2vt4u4+CEas1yu/x//DE' +
        'asuzr/0//CFarywp8z//ALYpzun3x7+BJYpzur3z//BGar0vn6v//CFaq0vn7u99CEasxxo+u/+CEZsvwo9w/7CEZqttn7w//DDcst0o/y/9ECbtt2r/z//EDZssyp8u/6CEYquxp5u//ECb' +
        'tvyq+u//DDassyp+t8+DDas3xt/u//DDbtx1v/w//DDarxzs/w//CEaruxu/w//CEar0xt/x//EDctx1u/0//ECbt10t/0//DDaryxs/x8/CEar1zs/w7/DDatxys/v//CFZpxwu/y8/BGaq' +
        'yxs+v69BFaq0ys+v//BGbqy0s/0//BGbr1xr/x78BGcr90s/y//BHcr/1u/288BGdr02v/59/BHds67s/08/BIds/4s/4//CEfru7w/7//DDezr///9//DEm+v+//0/7',
        'AJVbC2Lw7FCAHUXA1Jtz8AAENN9pAh0tyABID6Q3ciqmA+F91S0XWpiA9G72V1YYwBA9I6Ea4gm1/A+K6PdGmz7IAAL6XhP64DbAEJ5akPG3akAHG5gkHHlf6AII9inGKog8AKI9foIJol9A' +
        'KH6dmJKorFAKF5dlMOoqCAKG6ipQQqtHALH6htQQrvQALI7htOPrwXALH6hqKNqvQALG5ekGJlpBAKE3diFHkkBALE4fkGFjmOALE4eiGFinRAKE3YgFEffBAKE4VkFHgeAAJE3ciCGdb8AJ' +
        'D2cg+DbU2AKE4di/EgY9AKF6clCHnhCAKF6elCGpmEAKE3gk+DokBAKD2bh8Ami/AJD2Zf6+jc8AJD2bf69jb7AJD2ef6/ko9AHC1ce5Bjt7AGDzUZz4Zh4AIF2Xbz3aX2AKH5ce36cU0AKH' +
        '4dg58bRwAKH3dg68cMvALH3af78eKwALH2ag9BfL2ALG3ch/CiIwAMG4ghBDlL9ALF3fhBEkM9AKE1ad9BaJ6AKE1ac7/YH0AMF3ae8+aLxANF3Ze88bIvAMF4Yd87aGuAOG6dgA9dLyAPG7' +
        'ikEBiU4AOG6fjECjT6ANG6XiFCkQzAMG7gkFDkT1ALG7dkHGlV3AMH7VjJJqT4ALH7UhLLuOzAMI70mLLvLvAMK8RoMKwU6ANM7RjL/vd3ANO5NkMa6svAQP2N5TST2q',
        'JAKJOGJaEJcEJeFJfIJfKJgHJfFUZIhhEYfHfgEggEjjEgiEfiEbfFdgEfhEijEegEfeEhgEccFigEkjEhgEabFdcEgdEgeEjhEhgEhhEomEsrGmnEhgEmkEkiEifEjgEifEheEheEmiEkiE' +
        'hfEhdEjiEeeEdcEeeEedEeeEddEecEecEeaEiYEoXGtAJzAQ',
        'AIcAMdAPdASeAUeAWeAYfAafAbfAcfAcgAdgAdgAegAegAegAfgAfgAfgAfgAfgAfgAggAggAgfAgfAgfAgfAgfAgeAfeAfeAfeIddPbcTbbUcbYdcdedgffgggfggcgeZfdYgcYgbZgccgc' +
        'eheghefhffheghfihfjigjigjigiigiighifghfghfghegiefheehechdbgbbgbcgbcgcdgcdgddgddhdehdfheghfgifhighighighigfhfegecfdbfccfcffdhgfihgihhhhggggefeced' +
        'ceceedgfehggiggihhjhhkiijiiihhhhhhgghggfffcedadbadbbdbadbbebdecfeefefgffgffgffgffgfggfghghighihiihiihihhihhhhhhihihhihhihhhhhiiiiljjokkrmksnltnl' +
        'snlrnlqnlomlmlkkkjijjhiihhihgijhjlijmjknkkmjkljkkikjhjjhjigjigjhgiifiigijgjjhjigjigjigiigihfihfihfihfigfihfihfiigijgjkhjlikmiknjkmikkhkigjhfihfi' +
        'hfihgihfihfihfihfiigiihjjhjjijihjgghefgceebddcdddeeeefeffeffeffeffeffeffefffffffgfffeffeffefedeedeedeedeeeeeeeeeeeeeeeeeedeedeedeedeeceecefcegce' +
        'ibejaflafmZgnYgpWhqUhrSitQiuNjwKjxFkyAk',
      ),
      register(716.8,
        'Alljlyy/AMZadwz/AKZbdyv/BJYbet1/BIYdgs2/BHYdgp2/BIZekoz/BIZgnpv9BIajlnz+BIbnlo15BHculm7/CEZ2nj1+CEZ9mm78CEZ/ml9/CEY9kl+8CEY/kk8/CEY3mk//CEY+ll+/' +
        'CEZ6ln2+CFZ6lo47CEZ/on59CEY9mo9/CFX/ln6/CFX6mp6/CFX4os//CFX5np/6CFX3nq76BFW1oq55CFW9np/6CFW2nq+9CFX1lo+/BGX0nq//BGXxpr//BGX1mr//BGY1mt//BGY0ov7/' +
        'BGY2ku/+BHY6jt/5BHY2ip/5BHZ1kt/6BIZ7kv75BIY4ju+7BIZ7jt87BIZ5lv98BIZ1jv/8BIa5ku9/BJa6ku/+BJa7o0/+BJa7ny68BJa9s166BJa7oz25BJa8mx06BJY4ly27BJZ2m237' +
        'BJZ0k336BJY3h276BJY4h379BJa1j797BJZzi5+4AKayf5//ALbtg27/ALbmo6//ANemz579AZqrj/4/',
        'A6v6KOHwA6zAPLLfA71CSUXWA72DVdc0A74DWjioA85FZnm5A86Hdrn6A87Ihto7A98JmvsAA98LtzyDA/+M066HACBM+C+QAECBDHEYAEC6EIJbAECAFJLdAFDYEJSdAEDdEIWRAECkCFgC' +
        'ADBpBDiAADBvBCgAADBzABc+ADBxABZAADBmABTMADCd++WKADCa98WKADCc+9DNADCZ+96MACBU980KACBW+9/MADAc99PPADBe76TQACAY55RQABAW44DNAB/W11yJAB/W12lNACAZ35gR' +
        'AC/f58kSAC/i7C6SABAg8HAUABAa7KDUABAV6KBUABBW6I+VAABY6H7UAAAZ6I9RAAAZ5ICQAAAY4GBSAAAX4G9SAAAU4D4TA/AS4C6TA/BV4B7TA/AX5A8UA/BV6A8SA/BS6A8PA/AQ493L' +
        'A+AR491JA/BU5/4NA/BW4/5PA/BW292MA+BV060JA+BV054IA+DV03/NA+EW1zGYA9EW5qAWA9GYJnHU',
        'wAHtAFsCEsFEqGEnIGiJIeJKcJLZKMYQMRZKccNZfPhgKdhNXiOaiOdfMggKehLfhLjhIihJfiKhhJhhJbfMegLggKihJchMXfNfgKihIghJmhGohFmgGkfHlfGnfFlfGkeHhdIjeHkeGkeG' +
        'mgFkgGigHjhHkhGggIdeKkfGkfHjeHicHjaHkYGmSGmJGkAI',
        'wAcvBcuEcuGctHdtJdsKdsLdsLesMesNesNesOesOerOfrPfqPfqPfpPfoQfnQfmQfkQfjQfiRfhRfgRffRfeRedRedRecRecReaReZReYSeZSeaSeZUeZVfYWfWXgUZhSaiRbiScjVdjZdj' +
        'cdjeekdfkbfjZfjafjdfkgfkhgkghkfhkdhkdhkchkbhjZhjXhjYhjahkahjahkahjahjcgjdgjegjegifgiggiggifgifhiehidhidgiegifgiggihhiihijhijhiihiihiihihhihhighi' +
        'fhifhifhighihhiihiihiihihhighifghdghbghbghbghdghegheghfghfghgghhhhihhihhihhhhhgghfhhchhaghYghXghXghaghcgheggfhgfhgghghhghhgihgihghhgghggggiggkhg' +
        'mhgohgohgohgohgohgnggmggmggmgglgfkffkfflfflgflgflgfmgfngfngfngflgfkgfkffkffkffkffkffkfejfejfeheeheeheeieeieejfejfekfekfekfeledledlfdkfdkfdkfdlgd' +
        'mgdmgdmgdlgdkgdjgdigdigdigdigdigdjgdjhdkhdkhdkhdkhdjhejhdigdggdegddgddfddfdefdhfejfekfekfekfekfdkfdjfdjfdjfdjediediediediddiddiddjcdjcdjcdkbdkbc' +
        'kaclZclZclYclXcmVcmUcmScmQbmNblLbkIbkEb',
      ),
    ],
  ]},
  // f1
  {lead:true, vowels:[
    [ // a
      register(260.8,
        'BPLQhcg1uy1qtttxw8/8/+BNKMmdcmzouxjn1xx523//BNJLddZjqlnjehplt+////BNILccajrlmjgjrnpy////CMILYdbjqmkghjlkp07//6CLIJShejmrnhnnjkt18//9DLHIMehkjrrl' +
        'tljnr4////DLGJKdonjrsfkmkqrx////DLFOKepnj0ygmqfwvx///+DLERQhnpksninmc3vy///zDLFPPdlnioiagjc1v3///+DLERPbgjfqfUZhWit5////ELFNJYdghsfRcaZZgs7//wFL' +
        'HJHWcgeheRaYaYdl38/zELFRKXceeobPbWWafm5/5qEKFRKYdfencPaVUYgm4/8sDLGNJXdgeleRZWXZen2/9tELFOJYdfeqeQZWWZfq5/6tDLGSLYefdlaOYVUYeq2/8sELFSMYdgelbQZV' +
        'TYgsy/+wELFRKYdffocPYUTYfrw/7uDLGRKYdfdpaPZVTXdrx/+wEKFSLYegdlbQZWVYfry/9wDLGQJXefdudSZYYYbo8/2qELGNIVdfdkbSYXZZZm174vELGQIWefdwbSYXXXZk2+3tELGQ' +
        'IWefdsbRaYYYam491qELGQIWefdvdSZXZXZmz+2tELETKVdfcjaRYXYWcsw610ELFSJWdfepeQaZZWbrr53xELGKITdfdhdQYZZYYou044ELEPNZdhdkYTXWYXj/y54xEKGJNYgfekTYZeYa' +
        'or+75zELFQKXdffqeScbaWbpq661EKGJKWdefibQbZdWXjs320FLFOIYegfteTbaZWcmp50uEMFNIXdgfmgTbbbXcox1zwELFOJXdgetdSaZYUbns0zyFLDQMYdgencUdYXXgst311EMFNJW' +
        'dgeneTbbaUdmv41uELGILUcegigRZbeWZhvx0tFLDQLYcgdkaUbZXYgp49uuEMEKRYdidhYZbeYck056x0EMGIKTbfggdTaZeWbh26ztEKGJKTcgdgcUaXZTci16xsEMEPOWcgekbVcXXYfo' +
        '13y7EMGKKTchegeTbYZTbhx2zvEKGKKUcjdidTaZYTckvzxtEMEMSZejdiZXZYdbirx003EMEOLVehfnfUaYWVfox43zDMGJMTbghigRYZYWcisz32EMEMQXdhdhXVYUVbjpv700EMFKPYfi' +
        'bgWXYZUel1y001EMHJJSegehfSaYZUfi/730ELGMJUfidmbSYWVYhlv851DMGJNXihfjVXXZUgxy128+DMHKMXjhgiVXXYXgv7328/CMHLNXhifkcXYbWhv8738/CNGQOWhkgnfUdgWerw6/' +
        '7/CMHNLWkmiqkWcefj7r9//+CMHNMXkmjrlahihqls//+/CMGTQclolroiusmmru76//BNHOVhnpsytntumv0//67/BOMWjhy///zqutxx+/////',
        'Aiw44T2Rf8gm5gTjb3UNMMAiw3wSxRw7d57Uy8H9QDTgAjx6sSxS1/h+/VyCJpPGooAky8rVzW5DmECa7FQrSNqDAl0+nZ2a9GsIGhFKVtQJtFAm3/ii1a8KuJNmHRWxO66GAl3+eswY5NtG' +
        'SmEX3xCwIEAk27assW2KqBSj6RrtHo12Akz6XruY3SuBTm5IqpJju2AkxCYr9i9XzGfv9H4wQmU4AkvEXqCl+Z1Edu7H1uUiSxAkv9QlCf5Wx9Yi040NxOoVAjvxLe8Vv9k17Oru5Hq5CRAi' +
        'uwKc5Sr8fw4Mkr4Fm4COAitwHb4RpAep2JgmzCfz8FAitwGb2Qo/dn1IejxBcs9EAiuvHb1Po4dp1JfkxAcs/HAivwIc2Qq+fr4Mip1CkzCKAjwyIe3RsHhq9Oiq3Em4DLAjw1Jg5SuKlsAR' +
        'ls6Jr/KOAjx0Jf5StLlt/Sls6MsCKOAjwzJe4RsKks9Rjq4JqBHLAjvyId3QrIip7Php2Ck7DJAjvxKc1QrBho6Pgr3Af1EMAjvwMb1Qr6go6Pds5Be0FPAjwxMb1Qr8ho7Qeu6Ci2FQAjwy' +
        'Mc1RsAhp8Rfv6Dm2GRAkwzNc2SuIls/Tjy9Hs8KTAlx4Nd5UwNouDXo2ALwCPZAly3Qe6VxLpyEar7ET1CUhAly4Tf7WyJq3Gar+KX8EZoAmxBSj9a0Qx0Iar8IR1DUsAoyGVrBi6j93ceJE' +
        '9Kuw78Aly8Rh7WzHzvAZt8DSv5SjAly4Rg7VzJq0GexCNdDHanAky2Pg6UxEpxEbw/IZyBTfAky1Nf4Tw/mvCYu8DUw8PbAky3Og5VxGqwEbv8EWzCTdAly6Ng5VxMpuEat6EVwEQXAlz6Pg' +
        '5VxHowEZs7HWtFPSAm09Sj9Z2Ou7Jg0GTjxNcAAmz/Ql/c5Wy4Mg3BQg3PXcAmyBTm/e6Y13Qj6ANUHaZgAmz7Uj7V4LuzFc5+/JSqLRAn19XmAb9Tx7TqCWl7To6GAm09Sj8Z3Pr0Ldv/La' +
        'uJV3Am07Uj8X3Lr3KgzEOf0OdvAn1+XnAd8Tz/Uo+NZqHct/Am0BVn/d6Wy6Ri3DUm+WexAm0+Sm8a3Qu4Mhz6Oi8SVlAn0AWp9d6SvBSl3Xa0DeCRAmyCUp9d6Vx6Sez9Vm+eDUAmzEYqAi' +
        '+c7+boBCXYQow7Alz+Ym9a8Q58Tl+9KVY0djAm1CdtFmDbFIm2LOm8e8AGAo1Lj5PzLvOVyHUlsAoFPOAq3Pn+W5S4Vh7Ug2Ae9ancAp3Pn8V4R2Xf9Wi39pAcjiAl1HdxMpFqHPrpPZsrXh' +
        '3zAiz7ZrDf6Q6KWmFRSd0vuhAiz8btDg7U7ObqH1MpW+MiAizFevFmBkAUltR1RvdIQCAkzMkyHvGoKhEYf9hv9YcHAp3SoJAzItdtIhnHoo6jhQ',
        'GANGALGAIGDJGEHJFJQIJZKMkNN2WG2ZK2cJadQTdIjcKkfHcdOgeLogJojIjjGjhHkhHdgOYgJehOehOdhPplKelSQhL2mV2nKbkcIfNYgKUgMdgRmlHWhRGeLpgW2mMHeXPgSkjKLfTZfW' +
        '1mIYjbGdVyhU2kSIdVbcb2jR2iP2gYseWcWOaSNvTT2XU2SR',
        'ABKADLAFMAGMAIMAJNAJNAKOALOALOAMPAMPAMPANQANQANRANRCOSEOSGOTIOUJPULPVNPWPQWRQXTRXVRXXSYaSYdTYfTXiUXpVWvXW0YV4ZV6aW7aW9bW+bX/cY9cZ5da0dbuecnedfee' +
        'YefTegQehQehSdiVdiZdiediieikeilfikfiigigfhefhcfhafhafhbfhcfiffiggiigikgimgiohhphhoihnihliijiiiiiiiihhihhihhiihijhikhikhhjhhhhhgggeggbggZggXggWgg' +
        'XggYggZghbhhchgehhehhehhchgbhgahgahgchgfhhiihljhnjhokgmkgjkgdjgWihRihOhiPhiUhidiipjh2kg/lf/le/le/le/ke5keqjfaifOigHhhFghHghLghPggTggXggYggYggWgg' +
        'TggRggSfhVghbgghhgkiglifkjfijffifbhfUhfMggEfgAfgAfgFfgOfgbgfnheyjd5kd7kc4kcwkdjieTheGgfAfgAfgFggNghVggcgghhfihffifZhfRhgKggGfhHfhOfgYggihgqiewjd' +
        'zjcykctkdjjeWhfHggAfgAegAehJfhXfhkggwhf5if+jf+jf5jfujfgifRhgHfhDeiFdiOdhaehofg2gf/he/hf/ie/ie/he/he/he/hd/gd/gc/gc4fbyebrealdahcadbZabZYaYXZXXYW' +
        'ZYVcYVhYUnYTtYS0YR7YR/YQ/YP/YO/XO/XN/WN',
      ),
      register(529.2,
        'AMRhkeiq/mzAMSijbfm/nyALTlkhjl/nuAONtubti//oBJPwshvh/vsBGOoqcqj/5uCFN1qetn9/1CEO9rcmi62zCFNotchh/x0BKPpqPbm/nzBHPtuPYq3qsBMPwjLVd/wrBUJymRXW6mqB' +
        'LPtiKVd/hpBNOniJUb/epBTJkpPTT7oqBPLkkJUZ/fqCJOjjHSi+ipBRKpiKUX/goCIKonOXT/poCLNkfHUf/grCIPigHTk/lrBOIkjNST+slBKKklNTT/qnCIQlfHUi8jqCKNkeHTd/huCK' +
        'JmkMSU/nsCUKlhIQX5m/CIOifHRj3mqCOJlkIRY/nxCHJhlLRX/lvCINjgHRi8mlCIMkhIQh/ipDEKipWUa/xuDEKlnSVc//rCILqlJSe/moCIJqiLRc/omGCKhlRWY3/tDFKkkPTd/0qDFN' +
        'phKSh/qjDGJkiNRe/uoGCKikRQY16rCGJmkOXe/utDFLkhMSn/ljDGJjlLTh/n0HCJfkQOa2+sDFJllOdd+ypDFLogMRm7mkDHHjjLUb8onGDJgkSOaz3oCNJ3hKUd7joDGLriKRn7mqDFIr' +
        'jTUY/omEEJikRMb/rsCHLqgJSm4inCIKqjIRm4soDKHljJUf/nxCIHioPSb/nzEEIhjSMa6srFEIfoSLa6uzEFIdvSLd/61BMKahRNj/n0BGbttVVz/x6ALVriac//o0',
        'ALWZwUMB3kvAKWZzTODyp0AJVa1TMFyq3ADTZ4TJJsn4A9RY1UFEigyA9RR2UA5ZgoA+QM5SJeSjiA+QK4QHaRpiA/PL4LGYQvnAGMK7E/p9ueAHMM9/7w6iWAFLO/HB99VWAFMPCLGDQJUA' +
        'GKYAJE662PAELY/KD362OA/MW8LD6I6PAIKW2E+z61KAIKX097w0kGABKY7IB7/PLA5LZ5IA+HJNAFId2A92t0HAGKa0784vrDA5NY4GDAUPQA3NY5HD+q/QAFJb4B+2w0HAEKc4EA033LA3' +
        'MY4IC5+AMA/LY2D+048IACLY1/9z1vHA7MV3HC64JLA4MV3HB52EGA/Ka3/90t3/A8KX2/+11x8A2NRyDB9F19A2MSzFC+R4BA7KX2DA6t4EA6LRzFA60CEA3MPuE+67DBA3MRzDA6+2/A7L' +
        'X2A/4h4+A6MQzD/62N+A3MNsB443S7A3LRx/632c8A7LWz660ts/A7MRw/8414/A5NMqB63296A5MOv+435z+A9MU2863oyGA8OP2F/+zaGA7OLyF++5R9A9NN6C/9+NFA/MV234/mnAA7OH' +
        'yA8B5W/A7NHzB765H+ABMA77501/LAEMA752vxGKABOG/G8+kVMA7PJ7L9AJXKA6QI3K++BVGA6QI3J+8/WGA5QJyI846TSA5RNuJ820MCA+WOsH73qJAA9dFnC05pql',
        'wAFtAEjAIUALIAHIAIIDJIIKIKL3MO4cIvVMhXJucIraIcaOtdM4iVkaOTcOyiS4lXWcVVdTwlNqfMTePlgOwkNcgUWhSukMphOKlKPmNohGbgRIsITlRtkHVgTItOSlT3kPZeUIrRJlV0iN' +
        'QdVImQfcZ2fTIdVIiV0cVzZWfWXIXRIcOIeOIZOKLRgESzAP',
        'yAPxAPwAPvAPuAPsAPqAPoAPkBPhBPdCPZCPVDPREQNEQJFRHGRFGRDHSBISAJTAKTALUAMUAMUANUAOUAPUAPUAQUCQUEQUHRUQRUeRUsSV4UW/WY/ZY/bZ/ca/cb+bc3acwZcpZckZaiZZ' +
        'iaZlbapcctdewdgxehxeivdisdhpcgkcfgcddccecdhdenegufi0gj4hk7hl7hl4glyfksejldiddgWdeTddUdebefjehsgj0hk5jl9jl9jm5imzhlrfkheiYegReePfeRffWfggfiogkuhl' +
        'ximzjnyimwhmrgmmfkffjYfhUfgVfgZfifgjmhlsimwjmyjmxjmvimqhmkhldgkXhjUhiUhhXhiehkkilqilvilyilyikvikqhkjhjbiiSjfLkdHlcHlbKlbQkdYjegigmhiphjphjohijhi' +
        'cigTjfKkdEmdBncBocEocLmcUldfjeoigtihuihtihpighigWieKkdBmdAneAoeApeAoeHmeTlehjftig0ig3ig2igxhgnhgahfMifAkfAmgAngAnhAmgAlgKkgaifphfygg1ggyggrfhgfg' +
        'RgfEhfAjfAkfAkfAkfAifOhfgggvgg4gh6gi3fiveihdhPegAffAgfAigAihAhgDghTfhmeh1ei8ej+ej8ej0dkwcjrbjmbjgaiaaiTahObhJbhEchBchAdhAdhAdhAehAeiAeiAdiAdiAci' +
        'CbiDahGYhIXgMVgQTfVRebOdhMbnJYtGWwEVzBU',
      ),
      register(705.2,
        'AKbumss4AKd3nvy/AKe2rz4+AKh5mu//BJjzlp7/BHkozp43BHeoxo07BIdowoy3BHdp0m23BHhntl6/DEeiv1v3BGheZg6zBIebTb6pDDfdno/wBIifTb5nBGqdWgxoCEagko60BIieSa3o' +
        'BGjcVowvCElfajxrALdfUVtxBGlcWl0vCFvfTiz0BHgdRYtwDDjbco0sBIbaQbxrBIeeSYsvCEebVn0vBIceSYrsBGdbUbywDElfUl1uBHbeTYssBGbaSbvpCEdcSk0oBHadSXprCGcbSezo' +
        'DDmfWl2qBJYcRXomCFcaShznDDwZlm/xBLYbQWsnBHaZRctnDDifkn/0AMYdQYxtBIZbRbuoCEmakm2xAQXcTYyrALZdUYwjCEidmxw/AMXcSc/wANZcXg75CFmbjnxwBJZeWm5zAQYdb4u1' +
        'BHgglmsvBGefigr1ANZeXhszAOYfcmq0AObgdkpzAKflkju0BJktrjo1BHai5sqyBIckqo2uBHmsww9v',
        'AJtlez7kAJsldx9oAKrjVnApAKopNhBpAInyLf9mAGu3NiCrAE19vnJ2AF2BwoJ8AG1E3kG9AG1HLf6pAI0ILa1jAOlKKWuqAPjKKSloAMyNPVdtANnOTaesAMwNRUfpAI1PTXdoANqOSabk' +
        'APnMMZZkAOpLLWaoAPgJMTXkAPiKLTWjAPlNQUXkAQhKRSTlAQhJNPQgASjLQOSZASiJPQRcAShIKQQdASgINOOZARgHLLNXAQhIKMMbASfHLNKXASfGIJIVASgGGJIXASfFILIVAQfDGIEY' +
        'AOfEEKIXAQeCGLMRAOdBCHGTALdCFMQUAPeEKRTVAOgFIMMXAJlHKQOYAOgGOUVYAQfFLMPXALgDMOYWAOhERXbWAOgEPSYUAIjENOaWAOgEOJcdAQeDNHZbALeDJacVATdCGiUSAReDJiRX' +
        'AJjFLfTfAOeEIfSYATcDJhOUAWcDKjQWATcDJjRYAOeBIhXZAFo8NiaYA9v+UldgA5wGWkeaA1zHZchc',
        '1AHnAMaAHSAERBEXFGfIJjHKgIJfVJ4XEhZOVeHxdJJiIeiM1dIQiEliPlgQIgHnjOeiLWjG2kHdgMWiHtjMUiEgiLpkPVhEgiLojPUgEmiOpmPNdEtiP4mIIcKjfQ0lKIaNfdP4hFIXPOcN' +
        '4gESZMLaJ4eFfXQIZJ4aGmXQQPKIPIIQHROHkJM1LK4AG4AI',
        '1AbyAbuAbrAbnBbkCbgDadEaaFaYGaVHaTHaSIaRJaRKbQLbRMbSMcUNcVNcXOdZOdbOddPdePdgPdhPdiPdjQdiQdiQdhRdgRdbTdYVcZXdfYdoZezZg7ah/ai+bj5ciuchgdfUeeOedPfe' +
        'VfdffeqffwfhxeiseihfgUgfJgeEheHheRheehfqgg0gh3fi1eisehgfgWggQhfPifTifbigligtihwhithjlhiahhPhfIheGheLheUifeignihsiiriimiieiiWihRjgRjgWjgdjgnjhwji' +
        '2ji3ijziiqhidhhUhfPhfQifWiffjgnjhsjitiioiihihZhhUhgShfUhfZiggigmjhqjirkjojjkjieiiZhhVhgUhgVggahgghhmiiqjirjjoijiiichiXhhUggVggZggfhhmiisjiukjtkj' +
        'pkkijjahiTghNfgNfgUfgfghtii4jj+kj/lk6kkwjkjijTfiGegCefHffUggjhhwii3jj4kj0kjrijfhjPfhAdfAdeAeeOefffgwgh6hi/ii/hi4giqfiXdgAceAccAcbAdcNeegfgvgh4hi' +
        '8hh5hixghkfgSdeAcbAcaAcaLcbcddtef5eg/eg/eg7dgwcffbdKbbAaZAbYDbZSbajccxcd6ce+be7beyadmZdhYdbYcWXcQXbKWaFVaCVZBVZAVZBVZCVZEVZHUZKUaNUaRTaVTbaTbfSb' +
        'kScpRcuRdyQd1Pd4Od6Nd9Ld/Je/He/Ee/Be/Ad',
      ),
    ],
    [ // e
      register(261.6,
        'ALdsunklpu42123///////CFRrrngaWfnuwy/3//////CFQrpmeXSegmrqpx/7////CFPrspeWSeejsqmu//////CGNs3tdVSfbirqqw997///CGMwyrdVReZgsrqy+/////CGM2updVRgah' +
        'stqu7/////CFLsskbVQgafqsmt++////CGL0sleWQddistov/7////CFLovibWQdbgrssx9/////DFLvpcYUPbZeknls143888DFMiiYVTOYZaglkjn73777DFMliXURLXXafiggo/9///DF' +
        'MliXTQKXWZegefm6////DGMnjXTPJWUYdgaem69///DFMnjXTQKXUZdfcdl4+///DGMtoYSOLVRXefafo/////DGMrkXTPLXTXdgbck5////DGMmjYUQKVUYdeebgw////DGMpiXTPLXSXcf' +
        'Zbiz////DGLxkXSPMWRXefYck1////DGLpiXSPLXSXcgZbiz////DGMniXSPLVSXbeZahu////DGLniXTPLVSXbdaagv7///DGLniXTPLVTXbdZchv9///DGLulXSPMWSWceYdmz////DGLx' +
        'mXSOMVRWddXdn2////DGLzmXROMWSXdeYdn2////DGLojXSPLWSWbfYahu////DGLqjWSPLWSVaeXYft////DGLxnXRONWRWccWbj0////DGLrkXSPMWSWcfYajv////DGLslXSPMWSVcfXZ' +
        'fs////DGLpkWSPMVSWcfXZfr////DGLtnWRONWTWddWZjy+///DGLumXSPNWTWcfYbjv////DGLsmXRONVSWdeXbjw////DGLumXSPMVSWdfYbku////DGLplXSPMVSVcfYaht////DGLqlW' +
        'SQNVSWdhaagq+///DGLrlXSPNWSWdgZcjs+///DGLpoXRPPWSYffXbn1++++DGLumXSPNWRVdfXbjt+///DGMlkWSQMVTYdgbZgr////DGLtmWSPNVRVdfYcju////DGMkiUQOPUVbheZiu8' +
        '////CGLtxXRPQWVZedXcm3////DHMhkXSPLUUWbgdUcm1666CILijXTQNUVUafcWbmz444DFLrlWRPOWSWddYaj0/999CGMigVRQQVUZgdZgu//+++CGMqiXUSOWTWdgdYgw////CGMjiXUS' +
        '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' +
        '/ac/ab/Za/YZ/WY/UX/SW/QU5NSwKQnHOcCORAN',
      ),
      register(524.4,
        'AgWQUeosrxxAiWOTgqq4xxBcULSgnvpuuBYRLTbhupttBVQLUZhvottBWQKSajxquuBZQKScl5ouuBeRLTelpjppAeQMVejljppBfPKSXefy11BdPIPWcfkppCbPGOTdfgooCbPGOSceirrC' +
        'cQFNQacgppCaPFNQZdiooDYPFMQZffmmDYPEMRahhnnDbQFMQYehnnCeQFNQZbgllDXOEKRXfdllDWOFLSZhfooCaNIMSaZtmmCZNGLQYXsllDZPFLSZdcjjDXOFKTZefppBaOINRXasooCZ' +
        'NGMQXZsooEVPEJPXcfooDYQEKTZijooCXNINTafrrrCYOGMRZZxooEWPFIPWbdiiDZPFKTYfhkkBXNJPSbbvnnCYNIPPaVvhhDZPGLOWleffCaPGMRaigjjBWMJPUebrnnCYMHPRbVrggDWP' +
        'GIMVcehhDZOFKPXegggBXNJPSbbukkCYNGOQZVreeDWOGJLVbdeeDXNHJJTbejjCXNHPTbZuggCZNGOQZUuddDXOJKITdcffDYOILJVefjjBXOIPUdbukkCXNHNVfYrllCbOGMOXfiffCZOH' +
        'NLWkiggBXOIPUecwppCZOFNVfXqjjCXOKNKWlcddCZQNMJScfiiBZPKMLXfgeeCaPHNTbarmmCXOGNXgevvvBXNIPYnjqxxBWOIRandjnnBYSINcicrppAUaXYfx57xx',
        'AH3z8DYwSyVA82x4FYya0VA2zvsFQqhhSA0wufBISMx7A1wtbAHQLv3A1wsZDIQOv4A1vpYEOfP86A4wmdDSiPB+A+xohHWpQCDA9ytKKawCGEA4yuHIby2hYA2wtBFXvwaYA0us7DTqrRVA' +
        'ztr4DRnmOSAysqyDPmlOSAysrsEPllPTAyssqEQllRTAysrsDQmjSSAytrrDRmkUUAzttoCOikXVA1usvDPhlMYADup6CQeiFbAFuq7CQelHcA1uv0FShpTbA3vw1GVhrUfADvs9FUhnNiAC' +
        'tq4AOcdHZA0sro8IRfAPA2sqn8IPb+PACtp3/NZVCfABtrz+LYbCYA0sso6FSdBLA2sql7ETaAKACtqDCNiXJkADtqEDOmcNcA1srk/GmcLQA4sqk/GjaGQACtrFCPkXKhABtt0DPngQfA2t' +
        'wp9GffQMA3rtj6CXYEAAEuuQETnYQ0ADux4FSnlTeA4t0rAHejWNA4syn9CZaTCAGuxgETrZT1AEuzxHTrmUiA8u3uGMmmZRA9u0pCJhgXHAGvwVFTpcT8AGuvIGUngRnA/u1zEUsndbA+tz' +
        'o+MjcNHAGsvOAOiXL4AFsu/FQgmIlAAu44KSiscZA+u90IOhnXQA+t8zDOmgMJACt53ETrbO5AGtyDFUkROxAGrqEBRTH6qAEpnD7ILBunAAosk3EP9wvA1owr6DT3vz',
        '3AGmAMYALOAHKAGRAIeANtEJ3JG0MEqSKjWRiZThcVdcRXdKYfLfhUeiTMiLOiO4hT4fRSjROkN4jS1gUImZIoY4mUzhXIkYKmW4jRxfSKiOPjR4iSseXIcXIfb4iUwgWIbaIVbxiUsfXIVa' +
        'ITe4hY4kWJfbIaZ4dV4gXISfIOLIQZkde4ec4gR4eP4EVtAV',
        '4AO0APwAQsAQoBRkCRgCSdCSaDTXDTUDTSDTPETNETMETLETMFTMFUOGUQGUSHUVIUZJUcJUgKUkLUoMTrNTuNTxOT0PT2PT5QT7RT6RU5SV2TXzUYxVZuWasXbpXcoYdmZdlZekaekafkbf' +
        'kbgjcgjchjdhjdhidhhdhgdhediddibeiaejZejYejYfjYfjZfjbgjdgjfgjhgjihijhiihifhibijXijSijOikKikJikLhjQhjYhikghwhg7hg/hg/hg/gg9ghzghnhichiUijOijLijLii' +
        'QiiYihiiguif6if/ie/ie/hf3hgohhYiiMjjEkkAkkAlkDlkKkjVkhnjf6je/je/je/jf/ig1ihmiiYijNjjEjkAjkAjkEjjMjiXjgmie1id/ic/hc/hc+gdzgemgfbhgShhLhiHhiHiiLih' +
        'Rigcifphd4hc/hc/hc/gc7geugffggRghGfiAeiAciAcjAdiFfhRggghexid/ic/id/ie+ifxhgjhhVghJfiAdiAaiAYjAZjAciKehYgglhfyif7if9hf4hguhhhghTfiFdiAaiAXiAWjAYi' +
        'AbhOdhdffthe9ie/jd/jd/je/ie3hfohgYfhKehAdiAchAchAdhMegZffpge6gd/gd/ge/ff/fg1ehochWagEYgAXfAWfAWfAWeAWeAXeAYeFZeNaeWbfecfldfsdfzee5fe/fe/fe/fd/gd' +
        '/fd/fc/ec/dc/cb/bb/Zb/Xb/Vb/Sc/Oc3KcuFc',
      ),
      register(702.4,
        'APQZxl2vAPNXwj/0ARMWre96ASMXrh41ATLXrm01ATMXqj20ATPYqhyzATPXrgz0ASPZsdvvAROVpf41ASLXnl4yBSKWokvqBRLVmd1xBRLVidxuBRJWkhwsBQLTjdxtBQLRib4yBRLThcwt' +
        'BRKVicwqBRLSic8xBRKTidwsBRKUidxrBRKTibvrBRLSibxrBRKTidyrBRJUicxrBQKRjawrBQKRjawtBQKSicurBQJTidyuBQLRjbssBPMRibstBQKQgbzxBQKQgbxuBPMSlZstBQLQhbwx' +
        'BRIRgd1wBQJRhbwwBPMTpXqtBPMQhXvyBRIRfYvuBQKRfYuvBPMRlYsuBQKQeWwxBRIRfZtsBRKRgYstAPMVvYtvBQMQhVtwBTGSkfxtBQLRjXsuAQPckZruAQNSmVsvBTGSkcxvBRMSoVru' +
        'AQOZmXtwBQMRoWruBSGQjV51CUFRnXywCTGSpXvuARMUpauuARNZxcrtAQRdxfuxAPWnwkvwAUgi3l31',
        'AovMrD6/AnuOgB26AmsTb+fvAkpaV7jmAincP1HfAgndS0VeAepaW3dhAcrWb5jWAcsSg82ZAcsSa/vVAbqZT8bVAaqaS5dYAZsMU6ccAarNR3gcAapLO0gZAarKS2ccAbsLU5jeAarLR3jc' +
        'AYrKQ2jbAZsKS4kdAZsLR4jdAZrLP2ibAYrKQ2kdAZrKQ2nfAZrLQ2ofAZrKQ1meAZrHR0mdAZrHS0pcAZqIP0mZAZqGOylXAZqCPzmZAZqBQ0lbAapEO0jaAZpCOyhZAYn8MwgWAZn9MxfT' +
        'AapBMzfUAZpAMwgWAXp7LtgcAYp9MugXAZqCPyhUAYqCPwjXAXo9NsiXAXnCOufRAZoFNwdTAXoCOvgWAWn7NqhaAXl7IoZRAYl8HqTPAXl6FmYSAXk5rfbXAYk4EjTPAZk6GmOJAYk2EiPP' +
        'AYj1oePWAZk2sgJLAal6HmHGAal3ElIEAak5EhHDAZj7HgNGAWk2ciUJARlkgkeLAPnhikkJAPpekakE',
        'xALoAKcAHQAHKAIODHZGGoJL1LKwQMPcIPeIleJZgFQfFmgLreNchFaiElhKfiGXiEdhFfhGViEVhEjgJpgMehGZgEpgNrfNbgEcfFufOjeKNfIbgJ3hItgQNhIegK3iHfgLIgLefL3gFfdO' +
        'HiPidQ3dFiaRHgSnaO3bEaWTHWWHdPHaSLSQmPN3OJ3CF3AI',
        'wAbuAbsAbqBbnCckDchEceFcbGdYHdVHdSIdPJdNJdMKdKKdKLdKLdKMdLMdNNcPNcSOcVOcZPbcPbgQbkQboRbrRbvRbxSb0Sb5Tb5Tc2VcvWdnYdeadWbePdfKegJegKfgOfgUfgbffhff' +
        'kffkffigfegfZggUggQggPggQggTggZgffgflgfpggsggsggqggnggjggfhgbhgZhgYigYihaihdihgigjhgkhglhgkhghhgfigcigZigXigWhhWhhXhhahgchgfhgghgghgfhgchgZigWig' +
        'UigThhThhThhVhhYhhbhhfhhihhlhhnghoghoghnhhkhhhhhdhhahhXhhXhhYhhbhhfghkggpggsggugftgfrgfnggiggeghaghYghXghYgibfhffhkfgqffuffvfftffpffjfgcfhVfiQgj' +
        'MgjMhjOhjUhibgijghtgg1gg6gf8hf7hf1hgsgghghYhiRhiNhjNhiQhiWhieghoggxhg4hf6hf4hfyhgphhfgiWgiPgjKgkHgjIgjMgiUghdggpgfzge6ge9ge7ge2fesffefgRfiFgjAgk' +
        'AhlAhkFgjRfhhffyee/ed/ec/ec/ec/dd0dehdgRdiGekBflAflEfkLejXdhmdfzde9de/dd/dd/cd+beuafaaiSajKbkFblAbmAcnAcnAcoAcoAcoAcnAcnAbnAbmBalFZkLYjQXiXXgeWe' +
        'lVdrVcwUc0Tb4Sb7Ra+Pa/OZ/MZ/KZ/HY/EY/AY',
      ),
    ],
    [ // i
      register(261.6,
        'Afu641z6u07018ot+////4AVs61z2wzvzvpomz//////AUv/1z0vrst/tsw29/////ATq/410vssxv4wx9/////7ASo944ywsq4ux9wx/////7ASk5312wtowwy0ot7/////ATi6/90wqmro' +
        'vzy45////9ATh///xxrivu11yv//////ATg3//zxpirq00uqz/////AShw/y0vmphgpmjcq/////ASgq3r0sfgcgsoia7y////ASgp5n1sfgcfjhealt////ARho6luqebcggddZrv////AR' +
        'fn4jpkbgfdddcYvy////ARgo+kpjaZdaccdYot////AQho/jniYWcYabbWhq////ASgpvjmhXTdabaYXm2////ASgqvknhXTeZbaYYk1////ARiq3koiYSYWXXbSen////AQgq7jmfWUdWYW' +
        'WRcq////ARhr5jnfXWgYZXWTeu////AQir1logXQbVXXaSdp+///BOjxwkohXQUVVWYRal////APfq8jmeWUdYYXTSew////AShtvnmfWRaXXZVam9///1ASgs1knhYRfcaZXYj1////BQjw' +
        'zmphYOXYXWaRek////APgr7kmeXVhZYXVVfz////AShwwolfXRaWWYSbn+///xAThvxnlgXScXXaWbl8///9AQjxylqiYPWaWXbSej6///AOk0ykpiZSVYUWaTci3///AOfs7lleXYdVWZVR' +
        'bx////ASgwvpleYSbTWZUak////zAShv7jnhZVfaXZXTdt////AOj9xkohYSXZTXaUai8///BOhxykleXTdWVWYQXl////ASfuunkdXUbSXaWZg6////ARgwzllfYXdUYaXUf1////BPhyyk' +
        'mgYRaXUWZQXo////AOhxzjkeXVeWWXXRY2//7/ARfvvkjeWUbSZaYVg3////ARgw1jkeXXdUXYXTdv////BOh9wkmgYRXXSWYRVi////BNg8wkmfXSYWSWYRVk//+8AQeuwjicWUaQXYXSf3' +
        '/7//ARfwrmjdWSaSYYWVj/////AQfw/kleYZeUWZWRc1////BOg1zkkeWUdVUYYQUq////APev/jjdWXbSVZVRcx////ARftvkieXVbQXaYUg4/6+/AQfv/jkfYadVWaZUey////ANi6zkmh' +
        'ZXXWTZZXVh7///ANfw1ikfXceVYcbWg0////AQfrslkfZTbUbcabq/////AQfsykkhZVeTbfcVg7////AOgw0jlgYZZXWbbWav////ANh92kmhaZWWVdbZWk7///ANi95kniaaXXVfcYXn9/' +
        '//AMg/ylpibYaXfiganr////ALbr2krkbhfenunqr5////AMaqxunmgbbiqojgy/////ANb2/otneqs176yx/////4AUj12uwueo5utw/zx////6',
        'AUWd0kO84ZNhAheyV5k/MlAVfBx9V4RwJsEk081GNRWqAWhsx/X4SsLhFo388g2NRoAWitx/W6TnKUAs3+K2n+jsAViywAT5SkHW6msASzm3h1AUh3xAR5RiEa6bv+V1u1g3ASh5y/M3Pd/Y' +
        '1WyrqBrhPxAQg0x7FuGYwPk9SbjRkZlxANgzqb/l/Vi9UvIQa27Ll0AMi1geyb5RZxLo+LY20EpyALk2gjvY2NVqIk5Fr1lCsoAKk2ekBc2ITqGg3Ex2l+1nAKl3akDf4GTuIf4Fz2o/5sAK' +
        'l3ekDg5HWzJg6HenoB0rAKl3UiBf4GX1Kh7JbjoGwnAKm3ciBg5JZ4Ok/LcnrSqkAMm1hhCi6Ob7TnBKbozn6qAMm1ihCh5MZ7SnCIZixbFvAKl3If8czBQxHf6FUejGhfAKm39e8by/SyHd' +
        '6EUemFjaAKm12b6Zv+QvDZ1+PXi+dQAKm3Gb4Xu9OuCYzAPXh8cJALn4Pe6ayFRzHe5JTgpHkOAMn2af/f2Jc5Oj/IWgyRwyANlydeAh2Jk8RmBGYhyVfyAMlzfc9cxCY4Kc69OVqKXtAKl1' +
        'Ha4Ws9Fq+Vz5GSf4ScALn1Pd+dyDh4Mf+/QWn2WsAOmxagBi3Km+TpDHZlxaSvANmxaeBh2Jp/TpEEZPjZ1wALm2Nb4Yu/GyAUA1DNZSAzANp5Qf8d1KW+NkDXfvBLKEANr3XjEk7QnGWsMX' +
        'htAdY/AOqycjGn8QtJayRWjnTiQAAMpxcfAg2KcCOiBOYkqbzCAMq4Og+e1JX+Lh8UanzoxwANs6QkFk7OiHWwOhtx2p/yANrwZjFj5PpFXuJWjz1aDxAMqxciEi5OnGUrISemzeEuALq4Fh' +
        'Ae2DYALkDRagxY6NALq3KjCg3HgDQoGVfi1U1UAMovaiDh4NmETqGTgn3R0rAMpvZhCg4MiDQpEUelAS7tAMr2Mi/f3JaBMmAWdjANCpANt1QmEk9QlIYzOkv3EiFhANrubmIm+VsJa0Ncr5' +
        '5nzdAOsveqMtEb3RjBgloyl6hhAMsycmHl9TpKVvLdhttGYhALr0HkDh5KjFSrIago8PuQAMqwWlFj6TpHVvKbgoAm4TAMqubmHl8WtIZyOdjtBqKQAMpuYlDi6SlGTrHbhs/n6QANqvPmCj' +
        '8QiGTrGfkuCM6VAOqxTsMsEWvQf6YssxG8UyAOosbtNuEX1Ok9ZnuAN3f3ANntfoJn+XtLb2SikPOzgwALny5jAe2IZ8Ji8VZZtAeKAMn1Hi8c2Ja5Ji8VbdwEoJAOpvOm/h8Of/PoCekm7S' +
        'xMAPqxKpFk/RiDTsHlpr4e1JAOmtDoDh7SeCVpFo2pshIHANegNbnMbjAPwNmr5Phjf8AOciOWtHVh+VyOptz4Sie3AOW9Sc4BhjplNYyrlzTAn/',
        '5AL5AI5AE5AE5BE5GF5KF5NE1OEhQFhTEcXGZXFbZGXbGdcLpgFmiGUgJZfLchLNgPJeMjeU0nGjmNLiNhgW5pHyoNJiOJgKldX5nIglVJeIVeT1kKqlOQgLadRvjMmkOJfNPdQzgR5lKhjP' +
        'UeGleNwjMdgSJaKhaU5iLuiTQeVJZOJZMJXOhRP5QI5KK5AO',
        '/AG/AG/CH/DH/FG/GG/HG/HG/IG/IG/JG/JG/KG/KG/LG/LG/MG/NG/NG/OG/PG/QG/QG/RG/RG/SG/SG/TG+TG8TG6UG4UG1UGxVHsVHmVJiWKgWLgXMhXMiYNiYOhZOfaPcaQbaRZaSZaS' +
        'abSbbScbTcbTccTbcTbcUZdVYdWYdXYdYadZdeaieamfaogaqgarharhapibnibjicdheYhfVhiUgjVgkXgjagidghfggehgdhgahgXhhTgiOgkJglFfmEfmGfmKfmQglagljhjsihyjg1kf' +
        '1kezlewleqldjkdbkeTjgPiiMijNhkQhjXhiiihwjg3kg6lh8mh8mg7mg4mfzmepldbkdPjfHigDhhBhiAgjCgjHgjNgjYgjlgjxhi4ji7kh7lh5lg1lgtkfhkgUjgKiiFhiDgjEgkHgkOfk' +
        'Wfkggkpgjwii1jh3jh1kgxkgqkfijgaihUhjRhkQglRflUflbfkifjogithhwihxjgvjgsjgmjgeihViiNhjJglHfmHfmLfmQelYfliflrgkzhk5ij8jj9ki8ki4kixkiqjhiiibhjWhkUgk' +
        'UflWflaflfflmfkrgkuhkwhjxiiviirihmhhdggSfgIegCegAdgBdfHdfSdehdeved3fd9gd/hc/hc8ic2hcuhdoheigeageRfeLfeGeeCeeAdeAcdAcdAccAbbAbaAbYDaXHaWMZUTZTaYS' +
        'iYQqXPxWO2WM6VM9UM/TL/RL/QL/OK/MJ/KJ9GI',
      ),
      register(526.0,
        'AhoeTku5t/3AikbUkqyp/1AkjaZlr1s8zAjhbZkq7ux2Alfbcjp4wx3AqdXgin1rx6AgeVbtosrx/AeaRWmmnqo2AfWPWfkltq5AhTOXXioyo1AoSNXUelonyAhTNVTfhnnzAlSNVTdhlnzB' +
        'qRNVPalimuBoQMVPZkhmuBpRMUPbhiq1BuRMUPbhgtzBnQMUOZgfswBmQLUOafhmyBpQLUOcdjl1BrRKSPbafhzBsQKTOcaektBlPKTPcdfkuBtQKWPccjj/BiSJURbcqm7BlRJUQbbpk8Bd' +
        'PMLMXfiqrBhRNPOZgktvBeSHVSec1l4CcRGRQcZxh3BgPNLNYfgnoBjRNONYhimtBeRJURbaskzBeSKSRbYui0AvRQPRbggmtBhROOQZehmqBhRKWQbdro1CcRGTVdbmn1BpQMSQechquBgR' +
        'NOUbgiquBiQJWSdcrr2BdRIRTfbnm2BnQMTRhbjtxBgQOMUfghptAqRMWThbkuzBcRIRVgbon3BiQKUTcYjnzBdQNMTcgelsAjROPTfdjuyBeRISWgctp0BdQJRSdWmk2BhRPLTegdlrBhRN' +
        'OTfffouBdRJUVgZqq4CcQFTXhaoo2BrQOQTfVfnwBhQOLUdYfqvBgQNLUeYfrxBzQMSVgXiuzBhQJVVfXup4BfSKVYjazt/AfSNZZjcoo0AwVQWmnpnwyARfmgjy/4uz',
        'A3/VSNBTnLtA2+UOBBTkYnA3/UN9EVkgpA2/VN7IWigpA28TK3GaeZmAO4PJxAZWSWAN3MHq6YNJMAM4MFl3VHEIAN4KDexRBz1AP3JGYoI7slAQ2IHWlC6pjAR3KJYnD+srAU4LKaqEDwvA' +
        'f4LIaqCFvsAj3KGZoADtuAa3JIYnCCrzAi3KJZoFGt6Ap4KIboFHw4An4KHboFFvxAg3JHZoDAtuAa2IGXoB9tuAr2IEXnA+svAt3JDZnCAtyAc4KHbrCBt2AR5LLcuB+vAAN5LLcuCDyAA4' +
        '6KIaqAL4+A+5IHXo7Lu+AJ2FFTk1Ff9AJ2GDSj0Cf0A82GCUj3EuzA93GDVj7CvyAK3JKYp/GvBAM4MMbsCMzCAE4LGbqCL46A94JEZpAI42AI6LKcvFJ3AAH5JKauCFvCAE5KGaqCIw8A94' +
        'IFYmBFv2AI5LKauEGyCAJ6NMawEHyHAF5MIauFJx+A54JFYnFGt3AD5MHbuGHxAAJ6NNbyGI1IAH5LJaxJK49A43HDUkFEvwA+3HEVmBDrzAI3JJVq8ApCAI2JHTo79ozA60FBQh88koA81E' +
        '/Oe86hnAF2FETn64ktAF1CCRk21bvAB2ECUlC/luA11FBTlE/lrA22GDVnGCnvA/3IEWpFDo2AL2GFSn9/l2AK2FFQj4ndAAK1D/Og2fXMAQzAvQh4kcWAnwAtal+mHV',
        'HAEHAGHAHHAEVAHoAHzFF3IF3KGtOFqSExYEqZFaXMZVMiaLebNXZLWaKebPggNXdLTbIddPvoFnmLHcQHhQ3rU3nVHdSHiQynM0mKMhOHgMvlP3sSYiSHfJsjM3mKYiOHdHfiP3oLliPHbM' +
        'ShO3oR3hQHbQHcP3mS3lTVaOJXGMXIbZQrbKybGyNInAKXAN',
        'AARAARAARABRACRADQADQAEQAFQAFQCGQFGQIGQKGQOHQRHQVHQaIQeJQjJRnKRrLRvMSxNSzOT1OT2PU3QU4QV4RV5RW5SW5SX3TX1UYyUYuVYqVYoWZoXZqYasZauaawbbxbbxcbwcbucc' +
        'qccmccibdebdabdYaeXaeXaeZafcafebggcfidfidfidfgdfedfcdgadgZcgYcgXcgXcgWcgWcgXcgYdgbdheehgfhighhghggheghcghZfiXfiVeiUehTehTehUehWehZfhdghjhhojhtkh' +
        'vlhwmivmhslinlifkhUiiJhjAgjAgkAgjAhiHihWjioki2mk/om/po/po/oo7nowlmgikOhkCgkAgkAgkAhjBiiMjhbkgolgymh3mi5ni4mh0mhtlhjkgYigNhgEhgAggAggAhfIieTjehke' +
        'vlf6mh/nj/ok/ol+nl2lkpkiYihMhgFggDgfFgfMheWiehjeskfzkg4lg5lh4lhzkhsjgjifZifQhfJgeFgfEgfGgeMgeUhefierjfzkg4lh6li5li1kivjhkigYhfNgfEgfAffAffBgeIhd' +
        'Tiegjeukg4li+mj/ml/ll9kl3jksiicggNfgBehAdhAdhAdgDffRgejiezjg+li/lk/ml/lm/km8ilxgkjeiVdgScgOchMcgKcgJbgJbgKbgMbgPbgScgWcgbcgfdfkdfodfrdfudfvcfxcf' +
        'ybezbezZezYdyWdwUcuSbrPanNZjKZgGYbDXXAW',
      ),
      register(702.4,
        'AeRf/hsnAfNg4ezsAhLk2f53AmKczhz1AqKa0gy/AuKa0h53AqKb1g/5AnKc1f3vBsJczg4uBkJcxc0oBhHgwfssBjIYygrqBfHYtconBjHZvelnBhGUxdgoBhGWtdnnBhGUzcklBfHRvbhn' +
        'BhGRxcklBiHS5bkkBgIRpbhkBhGSzaliCbFaqXtnBiGTvcqkBeGUwdolBbHkwZurBhGVvdqnBeGQpclmBdGVuauqChFSzdmmBdHPqbinBcGXtbrpBgGWycqoBgGQscknBfGVubokBdHYtZqm' +
        'BfHOyahnCfGQzcknBbJjudpqBhGWvcomBfIQscjoBbJgwaopBcIduZopBjIRpbhoCeFXraloBbIztaprBgGQtZmoCfFRuaknBfHdtaloBhGO3binBfIP0djpBcJswdtpBdHesamqBhHQzair' +
        'BdHiubnnBhIftbnpBhGVrbkoBhIRvZhpBiJSvaipBhJTsblmBeIWuckrAZNg4eitAZUryfswAkXl4muv',
        'Ap6KpPPJAo5DtJJCAn40pED9Al4vnDoaAj4wmDrZAh3xiDw+Ak2zfC9zAm1yfAL0Aizri7Z9Adxaj4MEAeyih/LGAbxmf9ZTAavie8fXAZvqY5gbAYwtV3hcAZwrd5jeAYywa5lfAX0yO4lf' +
        'AX1zm5mkAX33Y8pmAV23P4ogAWywa2kZAXxtg2lYAXxwN1hWAWuvLydTAYtvTzfUAYvwM0fVAXxvL0gZAXvqW0gaAXwtM1hYAXyxM3nfAWurY1leAWwsY2hcAWyuP1icAVvnZ0haAWvpZ0ka' +
        'AW0vR3mgAV0tl2mhAVwphzmbAWxsa1kYAY01V5oiAVuxZxkXAWwyY0nYAY04U4sgAWuobvhWAWtygudUAX00V1icAXzshziaAWvodtdUAX0tjweXAX1ur0jgAVutmwgcAWwqiweXAYyvjzfa' +
        'AVrsbsZPAVsacsWQAVxifuYUAW1qn1eeAX4sr6ijAU3oq5njAQyfj2qhAPwdd1unAQxjixyeASvhemrP',
        'cAFeAFfAGeAGbAFYCEYDEdDGlGL2GJkOLhXJsWQbcHZeEleNegIXhEhiLfhJVgEhhLveQbhHchIvfPcjJXhEomQblJSiEolQilMVgEljOmlORgFafI5kHciMMgJylOkkQJjPlfR5gKLbLZdK' +
        'sgQOaNNeM5eImcUJdLoaPkYNYWJOTHMTHURHhOLtPN1GI1AJ',
        'cAVdBWdCWeDXeDXfEXfFYfFYfGZfHZfHZfIZeIZeJZdJZcKabKaaKaaLZZLZYLZYMZYMZYMaYMaZNaaNabNadNafNbhObjOblObsPcxPc1Pc2Pd0QdvRdqSekUegWdeXdeZdhaelaepafsaf' +
        'safqaglbggcgbdgYegXfgXfgZfgcfhffhifhlfhmfhlfhhfheghahgYhgXhgXhhZhhchhfhhhhijhhjhhhhhfhgchfYhfVhfVgfWggZghdgihhimhirgjugjvfjsfjmgjghibhhXhhWhhYhh' +
        'chhihhohhthgvggtggohhihhcihYihUhhUhhXhhbiigiiljiojipkimkihkibjiVjiRihQhhShhXiidiijjiojhrjgrjgnjgijhdihZhiWhiVgiXgibhifhilihpjgrjgqjgmjghjhbiiVhi' +
        'RghPghQghTghagiihhrhg0ie5jd5jdyienifchfSggLggIgfMgfTggdhgoifyje4jd4jdwjekifXhgLhgChfAhfDhfNhgYgglggyhf8he/hd6hevgfhggUfhLfhHegJfgQfhZfigfinfhrgg' +
        'sggpfgifhZehOehEegAefEffNegaegpef4ef/ed/ec/dd2demdfXdgLdgGdgIdgPdgXchgcgocfucewcdsbdkbehaeeafbafYZfVZfSZfQYfOYeMYeMXeLXdMXdNXdQWdSWdUWdXWdaVcdVc' +
        'hVckUbnUbqTatTZwSZyRYzQX0OW1MW2KV1IV0EU',
      ),
    ],
    [ // o
      register(263.2,
        'BJTjsw/8////4462//////CFLgs6223/5832/3//////DEKfr53z05z/5p/+//////DEJgs36yw3z55u/4//////DFJgy11yy5z41p8///////CGIhw601z3z52s0w//////DGHiw60122x4' +
        '2vzx8/////DGHku6z006y42x31//////DGGos5yzw/x20zyy6/////DFHdmz1xv6z0usvwt/////DFJTjr5zutyxztkwyz////CGJUjp+1tuvuwrl310////EEHWfm51syuzrmotu/////DF' +
        'Gcgmyur2pwrlmqz/////DFHUfkyspojpqgenm/////EEHSfjwrongmpgdkj5////EFGYejsrmwkrncilp/////EFGuhlrrmljkkclm2/////EFGmhlrrmlilldjj0/////EFGthkrrmnkmld' +
        'kmx/////EFGshlrrmlilkdjkz/////EFGmimrrmkhlldjkz/////EGFohlrrmminmejlx/////EGFehkrqnojsoghjs/////DGFdgkssnqispegip///4/EGFhgksrmnipnfhjt///6/EGFf' +
        'gksrmoipmhjlu/////EGFnhksrmojnmfjkv/////EGFmikssmpinmfjit/////EGGfhksqmrhomegiq+//7/EGFpilsrlphmlckkx/////EGFmiksplqhmmdiku/////EFGniksqlphmmcjk' +
        'y/////EFFgijspmuiokdgjr/////EFGfhjrqmviokefjo/////EFGfijsqmxiokefln/////EFGgijrqmxiokfhlo/////EFGflkrrlsenlcjkv/////EFGfkjrrowhnlehlq/////EFGdlk' +
        'rsmsfokcllv/////EFGfjkrrnwiljfglp/////DFGZhiurmpikifdjg5////EEGbghsrmtfjhedki5////EEGZmlrsmrfpjZkjv/////EEHXklrsmqgrlZkkx/////EEHdhjusoxfkihfmg5' +
        '////EEHYgitsnofjjgcje3////EEGZklssmseoicihs/////EEIVjluplnfmidjg7/////EFGaklrtmugojfgjs/////DFHZfitqlnfmjfejf7////EEHcgisqlygnigejm/////EEHWjntr' +
        'moipjbhe0/////EEIWhkspmognjaie8/////DFHdgjrqo1gnlkbin/////EEHWejsrmnglkhVfd3////EEHYejstnqfmjhWge4////EEGcgkuuo6fkihahk/////EEGWkmtuorfoibgfx///' +
        '//EEIUkmytpuipmbnh//////DEIUlmysptiqoclk//////DHGXsw22u0p24zqt5/////CIGe2p1748/z14v64/////BKSitu1117r1xqr7w/////',
        'AgZ2oTH0HUCHjt5Zq1DottAgayk+GsEj5Km92VppBvrWAgbxi6HrEi2Mm9KRfwmupTAgbxh3GqEh0Lk9BTZ5oniFAfbxeyDpBavJh59VGYth8AAebxdv/n+UrJi15TJRpY6YAdaxZt9k9PiD' +
        'dw1QMOjJqVAcawXt6f8Of+atvM0e8JlXAcbnQr2Y4Od3VsqB8gFUm2AcdkHnuQxJdpPpu5/ajexIAdgoDmoOvJkqSq15Jcjb99AfipHo8U1Npzb08HqjtLT8AdhmMoDf7Ql2g6+csq/fX1Ab' +
        'dgHh7b1IYtIbcwx6OflqAbdgHf6a0FYrIeg068UtIqAcfiIg8c2IcuLfk3/Ab5NoAbdfGg+b0MbwKYiwtAb3KkAcbcHg/c1Qc0NYiwqDb1NpAdb9Ig/c2Rd1ObkyuEbATuAdbGHf9a1Qc0Na' +
        'iwrCYAJoAdbEIf8Z0PbzMZhunAZ8ImAdbEIf8Z0Pc0NaiwpCb3HoAdcVHe7Y0PbzMZfupCY0JmAdcbGd5WyNYwHTaqn7Tt3WAccbFd4VwMXtERZol5Rn5WAdccFd5WwMZvGTapm9TpBaAddc' +
        'Fd6WxMawHVaqo9Ur/aAdddGe6XyMcyJYctr8Uu9ZAeefGe7YyNdzJZdvt7Tx6ZAeegGe7YzOezJZcvs5Us5ZAeenHf8Z0Of0Lbeyv9VrBhAeepIf7a0Pg1LdezvDV0FiAeepHg8Z0Qi1Lff1' +
        'wDZ7LiAefmGg8Z0PjzJff1w+XgRjAefnGf8YzOjxHed0u7WhVlAefoFf8YyMjvGdd1w8Sj7kAefsGg+ZzOlwHgg4y/Vq9vAffxIh/b1Rn0Mjj71Df3GyAefxIiAb2QozMjj71Cg4FsAefxIi' +
        'Ac2QoyMjj61Ab6ErAegsGh/b1KmvKhi407Z6DkAehoFh+azClvKfi338ayqhAfhtHi/c1GnyNil66Bb/YoAff3MlCj6Zo3Rmq/7EeQZzAgg5PoHp/ku7XwzO88qZyQAfhxIjBc3DnvMnn68+' +
        'hi8XAfhuIj/b2JnyOhq8CElwAeAff2NmBh6Xm1Qkr/AFfu9lAhg7UsJrClwLhv8OCELc1fAgi5OoGl/jt/cv0KDOkeYPAfjwJkAb3FmzRjs/AFjtDLAeiyKlCe4Lm1RltA9Eh6CJAfg6SsJq' +
        '/hvIbx2J+BjHHNAgi7VxOwGo3Uq/+TEENUICAfj1MpGj+Uw6X11KJMN5O7AektKpDg8Nx7Xs4HNQJ3R3AektKpEf7Mw6Xs2HKPE8P1AdixJpEg6Tt7WtyEEMGDL4Adg3OtHm8ftAZ0yGBIZA' +
        'ZEAfg7Y2QwGr4XuAHUBGBJ2dAhi/d7V2OzBg6KXniQEJ0hAgjCc2N3OyElAPbvi1JL+kAeiKamCGIvH0aOUyq3JS7eAdjUtnUL95Uv6PQpidRZ2Z',
        '4AM4AI4DH4HI4EG4FG4GHzIFtJGVJNIHJINJQTJXWIIUIIWIZZKrfGtgEpgHqgGshElgIdeEbcEfeEgfEigFigFefEmhIjhFlhHfhFfgFghEhhFnkJjjGmjIfiFQcGXdK2lN1mLXiLNeIwjM' +
        '4lFqjMPdHcdL4jL4iHdfPJaGQaIhZQ4eR4fK4bK4UOrKLiAO',
        '/AZ/BZ/Da/Fa/Hb/Jb/Kb/Lc/Mc/Nc/Nc/Oc/Oc/Oc/Oc/Oc/Oc/Oc/Oc+Ob9Ob8Oc7Pc6Pc5Pc4Pc3Qd1Qd0QdyQdxRdvRdtRdpRdkRdeRdWRcMQcBQbAQbAQaAQaARaASaAUaAVbDWcLXd' +
        'RYeWYeYZeZZeXZeUZeQZeLZeHZeEZeDZfEZfHafKafPbgUbgacggdglegqfgsfgtgguggugguggtggsggrggqggqggqggqhgrhgrhgrhgshgthgshgrhgphgmggjgghggffgefgdfgcegceg' +
        'cegdegefgffggfggfghfghfghggiggiggjggjggjggjggjhgjhgigggggfggggghggjggmhgnhgnhgmhglhgkhgkhglhgmhgmhgligkigihgghgfhgfhgfhgghghhghhghhghhgghghhghig' +
        'iigkigmignjgojgojgnjgljgkigkigligmignignigligjigghgchgYggUfgRfgQegRegTegYfheghmhhvih3jh8kh9kh7lh2khvkgnkgfjgYigShgNggMggPfgWggfhgoihxjh4kh+kg/kg' +
        '/kg/kg7jg0jgrigjigbhgUggQffPffRffWfgdfgmgguhg2hg9ig/ig/ig/ig/ig9hg0hgqggeggUfgOehKdiKciMciNciPciRciUciYciddiidhodhuehzeh4eh9eh/eh/eh/eg/eg/eg/dg' +
        '/df/cf/bf/ae7Ze4Xe0WdwUdsScpPcnMclKbjGb',
      ),
      register(525.6,
        'BIwr0hw0/26BHnt0g00/2/BJpr6htu/z2BJesxmps/43BJdrympu/22BKcs0jsu//0BJfq1kxv/u2BHirwtty/u9BHopsrs0/0/BIllrepv/0/ALYksXhq/3/BIflpXer/x/BHilnWcx/y/A' +
        'MVjtSdl+4/BJVkrPWm/y/AObknSdo/0/BImloUav+s/BKakpTam/v/APVjtOaj6u/ANWjlUak7t/BIdkkUZv7r/BJaknVbo+p/AOUkrRai4p+APWknTZk4o/BJZjnVYp/u/BIfklUZs6y/BK' +
        'VjmVZm0t/ARRklSZiyr/BLUikTZm/y/BJXjjSYp6y/AMSimTYizs/ANRizPYi1s/ARSjlTYk1u+BJZijSWq1x/BKXhmRVp3v/AOSivOUi746BJTjtQXh905BLWinSUry05BIklnVWtuy/BLV' +
        'jrTUlwz/BHSjmRZc/52AMTkwTXn538BJejjSTouz/BIfklSTqu0/ANTiqRWi115BMRj5TUm139AMUhlTTnvw/BIekiVTquv/BJXijUSpsu7BKRksVWi217BITlrXah+38ARVklVVkyx/BJhm' +
        'lWVtz5/BKajmVVpv1/BLTlwVXj1x/ANVmwVWo0v/APYkmWVnz2/BJimkXYz24/BJjnqZY40//BIimtaY7z//BIimrZdw9//ASWm2bhy/7/BGZoucYl/4/BIg21roz///',
        'AA0hIVbbS0fA+tgIWZaO3RA7xgnbWdNGQA50gshYiSRbA51guiclXjiA72gmedlVmgA81eMbgjTlgA7xcDflfRliA7wcBPeWUbaA8KeGLPOYI4A+KhLNPMhD6A+JhIMTKzBBA+KiIMUO5AOA' +
        '+NlLTVWzGUA9QpJZZb0UVA+QoTWab3RQA+NkNOWO/KMA/NlOQXR2YNAAPoXUZX6knACOoRRZV2ZpAAKlMMWO5OsAALmPPYRBWXAAPpYTea8sgAAQqZUfc8toABLmQPXMeM9AAJmONVJhP0AC' +
        'KnQNXNnUlAEMoTMZSudiAEJnNKUKuPdACHlLIRHsLaABKnMMWOpUeA9OqUReWzlrA+NpSPaWxkvA/HlLIPJiIiA+ImMLSKjLhA7OpORaTtYpA7QrIUfXxqtA+MoMNVQjWrA8LmLJQHOFqA8N' +
        'rLQZWslxA7RvIXmewr1A6RuMVheRv2A7MnLKRNWPqA8LnMLTQZQsA8OrPRdYunwA8PtRTiaypzA+NrOOZRmasA+KoMJRMaPoA+LpNMUShTlA7QtITibtkqA7RwKWnc4suA9PuRTgb0nwA9Oo' +
        'ONRRXXvA9NqPQWSlYtA5RtNVia1mpA4RvaXjd4p9A+PsSSbYsaEA9OnOLRPPR9A7TjMKMEIO6A5TgHHHAD6xA6MfCEE9G88A7Lg8GHIP/BA4Of1YaRMSHA6Sc7faSBQ/',
        'gAJbAJTAGOAEQAEWAGgCJmLGoSFfVJYUGpcFulEScJIgGegMvrEgjKRgEgiLwsElmIQeEXgHolFrpEgjKXdGliHpmFaeKPdEedLulEnjHPdGNiFufI3pGgdNIfFYhLxmEujFZdKTeGsfH3oF' +
        'rhILcELgEpbJ3mFqfIObEadKtcI3kI3nK3mK3dKkJNIEKIAL',
        'gAcfAceBccCcbDcZDcXEcVEcTEcREbQEbOFbOFbOFbOGbPGbQHbRHbTIbUJbWJbYKbbLcdMcgNciPdkQdlRdmSdnTdoUdnVdnWdmXdlYdiYdfYdcYdaYcYYcYZcbZdfbdkcepeetgfvhfvif' +
        'uifriflhfcgfTegLehGeiEeiFfiIgiNghVhgeignjgtkgvlgvmhtmhqlglkggjgaigVhhThhRgiSghVhhahggignkgslgumgwngvngtmgqlglkffifZhfTgfQffPffQffTgfXgechehielif' +
        'ojfqlgrlgsmgrmgqlgolgkkfgifchfYgfXffXffZffdffhgflhgoigqjgqjhpjhojhkihghgafgWfhSehQeiPeiQeiTeiYfhefhlghqhhsihujiujitjirjiniiihicgiVfjPfkMflKglLgk' +
        'NgjTgibghlghuih0jh3ki4li3li0kiwjiphigfiWeiOeiJfiIfjJgiMhiRhhYghhgiphivijxjjyjjyjkwjjuijqhjlgjffiZfiUehSehSehUfhXfhdfhlghrhhxii0ji2ki3lj2kj0jjwij' +
        'rhijfhaehSegMefJefIffIffLgfPffWfffffpffwgg1hg3ig4jh3jh0igwhgqfgiegZefSdfOdeNdfOeeTeeaeefeejeeofetgexge1hf4hf7if9jf/jf/kf/kf/kf/kf/jf/jf/if+hf8ff' +
        '5ee1cewaerYekWedUdWRdPPdJMdFKdBIdAGeADe',
      ),
      register(702.8,
        'AMkuso7mANhwql7qAOgwrr1qANgpqy4mAQgqp57qARjzr92uANk+t003AMg9spu/AMezukw6ALesqmw1AOfkmx3+AOegmtuyAKmklr00ANhkkr0wAMtmgpzwBJfoq056BJmkmv50AddjXi3z' +
        'AQinbj7zBIlon122AMhhYp5wAWekXf/2BJzjkp7yBIpjmy35ARelXg/wARglaj+tAKgkis2yAQdjZj4rAWdkYi8uANeger4xAKekjt21AQdibh/tAPbeZi9uALgglm/6AMggXg/3AOdfZg/y' +
        'ALghno+5ALhfbl/+AMeeXg/zAMdfkm67AKmjlq//AOdhbi32AMdeYk67ALfglv27APbdZi4/ASckcl22AMefmwz5BIicmx4/ASbicj11ARdhcm12BKkdlvt/ALggcv5+AVchej51AKlipru/' +
        'AKkgqsu9ANcgbn37ANcgco38AMdhel5/ALfklk15ALgoqkwyALnytmuuBJdn3qt7AKkuxuyyANtv5u3r',
        'AMkRb+wrAMjPZ/akAOiOWAUkAShOTDNyAUhOTDSzAPkNVEm1AJsFaBu5ADv8b8wCABxzd4xUAFvKb3uXAPiCTwoSARgBQmnQAQhCOlqQAQgFLevUAOpFKeyYAJ0ENgwSAKvBLYpOANb9IUnQ' +
        'AOZAHStPALdGIS0NANaDGS1NANY9ERrJAKX/FPoDAJaHJVpIAPaEJWvSATcGLWsRARcGKWmOARaAHUrPAQY7ESnLAQb+CTkFARdEIWmLATeEMWsSATgENTtQARcCJNRLAQcDJRUQASeENVoW' +
        'APbAHPcFAPbBDU1XARdDLXtXAQbAGPeEAQcDJTo1ATgIReziATgIQcrWASfGOXmIATgHRb2xATgHUg/0AQdFQdd7APgJSmu/ASjMYoD9ASjLYl13APiIRkv5ARfGLizxAQgGPgqwALgFPgey' +
        'AJkGLll6ANeEIpsnASfHPz1tASgIQ0ztAPgHNuscALeDMojMAFi4MkiBA+r3Gos9A7u+LpvHAzswN1uC',
        'fAFhAGcAFSAFKAFMAFWCFoDL4JI4RFgXHlaIxeJUdGPiFwiLkhLIjIMmJ1kIYhKImKvhN4gJIgKSlI0jIMeKIkKsfLzgKMcFZcGqgKUbEWbEugLgeIUaEteLrhLKbGabHviKQbHIhI2hJ4iI' +
        'IcLRgK4lEmgOIfK1gL4gEZXIMXFNXEUVEbREjNIqLLvALvAL',
        'gAfhAfiAfiBfiBfhCfgDffDfdEfbEfYFfWFeTGeRGePHeNHeMIeLIeLJeMJeNKePLeRLeULeYMfbMfgNfkOfpOgtPgyQg2Qg5Rg/Th/Uh/Wh8Xh2Zhvagoagibfebfdcehdfmdfsegwfgyfh' +
        'xfhufhnfgffgVffNffKgfLhfQhgYhgghhqhiwhizhiyhiuhilhhZhhMhgAifAieAjeAkeBkeNkfajgmjhxji2jj1jjwijmiiZhhLigBifAjfBkfJkfUkgijhwji6ii/ij/ij5ijuhighhShg' +
        'GifBjfDkeJkfTjffjgrigzih1ihxigohgbggNgfBheAieAjeAjeIjeTifgifsig2ig6ih5ih0hhqggfggVffOffLffNffTffaffifgpfgsggrggoghjghcfhVegRegQdgSdgXdgedglegrfh' +
        'vghwhhthhoghhfhaegVdgUdgVdgadggdgneguggyhhzhhxhhshhjfhZegQegLefKefNefTefbegkfgsggwhgwhgshglggcffRffIfeDfeEgeJgeSgfegfsgg3hh+ih/ji/ji5iiwhhhggRff' +
        'CfeAgdAhdFheSgeihfzig+ih/ji/ji+ii0himghVfgFfeAfeAgeJgeXgfogg2hh/ih/ih/ii/hi8hhyfhnegadgWcfScfPbfNbfMbfMafNafOafQafRafTZgVZgWZgYYgaXgcXgeWggWgiVg' +
        'kUgmUgoThqShrRhsQhuOhvNhwLhxIhxGhxChwAh',
      ),
    ],
    [ // u
      register(262.4,
        'ASbvz/8//8///434//////ANfxt8+//7//948///////AMc1u7/+97//+118//////ANZ1u3/+86//7026//////AOY0x2/95/+//6y///////ANY1x1/+5/8//7y8//////AMYyv1/+5/6/' +
        '/8z2//////ALWwty/73/6//2t0//////ALWqpw//1////7+0//////ALWpnt//08///396//////ALVklp771/0++6wv3/////AKUnko20z9v31yxw8/////ALTnkpzywyuxwquu//////AK' +
        'Tnjoyxw4r0wopt7/////BKUjknzwv4p2wmioy/////BKTmjnywv9nxtjin3/////ALSnjpxvrqqvqfml7/////ALSokpzwsspysghi5/////ALUnkq0vssqxrgig4/////ALUmkqxtpntvqe' +
        'mh9/////AKUmkqzurtqyrhhf2/////AKWmjpzur4rwshgdz/////AKWnjoxtr1swrggez/////ALVlksyuplutpdlh9/////AKVnksztqotwrhlh7/////AKYmks0usvtxuiji5/////BKXo' +
        'jr0vswtwsjki5/////AKXnjr0urrswtiji8/////AKXojt3vrptwshlk4/////AKXljryurnuvrgmk9/////ALWilu0vrkwtogsn//////ALXilt2urlwuriqm+/////BJXkjs1urqsvrijg' +
        '0/////BKYjjqzurptvrgjh5/////BKXijrzurouvsjmi4/////BJYijr1vrpsuqgkg1/////BJXijq2urptwrklhz/////BJXfip0tqwsxtmmix/////BJWhiqytqqtvrklfy/////BKYhjr' +
        'xsqnstogkez/////ALXfks0uplxtqfpl7/////BKYgjpztqpsupimhx/////BJagjoztqvsvqikgw/////BJYgio0tplstoglfx/////BKYejrwtoixtrfqi4////+BKYeipwsokuuqflgy/' +
        '////BIZcinytoytwrjjgq/////BIYfipwrojsrmelfz/////ALYahuwssizrmcjq//////AKYcjuyuth1qnbls//////BJZeio0vpnsvpijfx/////BIadhn3wpqrvqljgw/////BJXZirxt' +
        'rizsmetl//////ALXZitxuui0soepu/////8BJXbioyvqlutqiml6/////BHYbhn0wqsuvrnmjy/////BIXdhoyupntuplmk1/////BIWZhqxvqjyuqlql//////BJVXjtxvuj7vpjvr////' +
        '//BKVZiv2xwp/yumsy/////+BJUaj2/1zn/6xuxz//////BKThv1z49r/8/rw4//////AMWnzz7/7t//9u3///////ATsh11/972///x47/////8',
        'AVTAxoQV7yIpKVfjDw+R8IAVcAq6XHd+P+UuxoBu+U+0AVlAo6WEdER9a0AG5dC5F3AUn7n4M+YEO8Zy490dC9TzARm1izN4RBDxQnuvqS8z+wAPluewOtL77jGbjgb44zFwAOmudvFpJ55f' +
        '+VgdX1u6JrAOnybwFqK44hAXhfd2rVTiAOqyZvbsH43n+VeJs2fWfbAOtvXudzG58l8Sh8q3eWc7APvuWua5IBAm/Tl1sc5fYCAPvxWvc7O6DpFYkyqazUcRAQv1Wvd7R5CqGZhvoUuLdVAP' +
        'xxUva6R8BoDaeumMqJa7APyuUvX4QZAnCZeumJnHd+APyvUvY5RBAoCYctmLpJbCAQy1Vwb5S/AqFYbtpOsJVAAQy1Vvb4TA/qEZarrPrDY/APy1UuZ3R++nCWXmpLo9Z+APx2UtZ2Q89mBU' +
        'VknIj6a/APyxUtX0P97j/UVmm/b3X5APyuUsVzN97i8TUll5Y2W2APyxUsW0O47k+STjl8a1Y3APy5UsY1P36kAQRelAZza5APy3UsY0O45k+QQej+aza4APyzUrXzM44h7OPfg5VxVvAPyz' +
        'TrWyM43h8PPjk4TwRtAPx1TqWyL22g6MNil2TsRtAPx4TqWyM11g5MNil2WsQxAQx7UrY0N02i8NOhm4YsS1AQx+Vsb2Oz5kAPRgo8iwX5AQx9Vsb2P06kAPSjp8izZ6AQy4UrYyO14h8NPj' +
        'm0etNvAPy3TrWxN03f4LNikxJpHpAPy4UrWyN02g4LOjk0OrHqAPy2UrWyN02g5LOjk0ZqKsAPy1UrVyO13h6MPll0fqTsAQz0VtUzO36i6NRro3etUqAPy2VtW0P36i6NSpn3csUvAPx5Wt' +
        'Y1Q05i7NRlm3bsX1APw6XsX2Qy5i8NRln5cvY5APw2WrV1Pz4h6NQnn6YuV2APw0WrW1Oy3g6NQpm5WuTuAPv4WrY2Pw4h6NQnl7ZuVyAPu6WsZ3Pt4i7NQlm6awW2APv4XtX2Pu4h6OSpq6' +
        'cyW0APv1XuX2Qw5h8QTus8g2Y0AQt7avb7Ty7nCVUus+j0dMASr/h4iFd0Q3Tb9zxe8qBWATrAi3kGe1O6WeC1wjBtIVAQq6awa7U05oCZVuu6Z1TWAPp4YvZ5Sx7kBUZvx+c5dzAQo9bxe8' +
        'Su/oEVaryBf4i8ARn/e2hCYwGyMZ1x0U1wnDAQo9aze9Uy9qHZdyzBl6mEAPp5Yyc5Sy8lCXbx05Y3dGAPp7Yyd5Ry7kBWauy0U0YPAPo+Zye6Rv7mCWYqvvU1dnAQnAe3i+UtDsGXiq03bA' +
        'buATmCk+mEdtS0OWrxGNztMuAUlFp9bGitU9cc3FWhAxLiAUkHu2YHmvR/fi7FOlGz8jAUiK5zZ/OwRBcg2LMhOn+gAXgbG4WwOrwFXkCdTZXs9T',
        '3AK3AH3AG3DHwHGlIGgIEfLEgOEdREUTEeVFobFebETaEaaFjdEgfEhfElhEdgEWgFbfFkiEhiEaiFbhEfiEfjEjjEslEnlFcjEeiEhjEdiEaiFVgFbgEghEmiEdhEXfFffEohFghEReEmcI' +
        '3hF3gGddHZbGzcG3dGhcGVZFeYFrYH3ZH3YF3VE3QF3FH3AL',
        '/Ad/Ad/Cd/Ed/Fd/Hd/Ic/Jc/Kc/Kc/Ld/Mc8Nc5Oc2OczPcwPctQcqQcnQclQcjQchRcgRcgRcfRcfScfScfTcfTcfUcfUcfUdfVdfVdeWdcWdaXdYXdVXdUYdTYeVYeZZeeaeiaembence' +
        'ndemdekdehdeddeZdfVcfTdfScfTcgVcgXcgZdgcdgfeghegifgjfgifhgggfggegheghfghgghighjghkhhkhhjhhhhhfhhdhhbhhZggYggWggVggVghXggaggeghihhjhhkhhjigiighig' +
        'gigfigdifbifZifYhgYhgZhfahgchgdhgeiffiffiffiffiffigeigfiggigiigljgnjgqjfrjfskfskfqkfnjfjjffjfdjgbigbigbigcigeigfiggiggiggigfigeigdigdihdigcigbig' +
        'aigYigWhfVhfVhgWggXhfZhgahgbhhchhehhghhihgkhgligligkighigfigdhgahgZhgXhgWggXggZggbggeghhghjghmhhnhhnhgmhgjhgghhbghXghTfhRfhSfhWehdeilfiufi3gi+gi' +
        '/hi/hh/hh/hh+gh2ghugglggcfgWfgUehUdhYdhedhldhsehyei3eh7fh8fh7fh3ehxegpeghefadgVcgUcgVcgXcgYbgbbgdbggbgkbgnbgrbgubgybg1bg5cg8cf/bg/bg/bf/bf/af/af' +
        '/Zf/Yf/Xf/Wf/Vf/Uf/Se/Qe/Pe/Me/Ke/Hd/Ed',
      ),
      register(530.8,
        'ATlx000///7AOltvtx+/6+ANmrsvu697/AMnpqst4/78AMoosrv0/58AMsoqsuz/99AMtqpuvz/5/ANrqpwxy/8/ANpqosxy/44AMslqtw4/7/AOelxkt//26ARbkugr2/4/AUcjvepz/3/A' +
        'Nghtdgw/z/ANeiucbu8x/AQZjsYgr/3/AZbiwakp/z/APehrZco/s/AMdhqYYn8s/APZgrWen/1/ASbiqUjo957AbbjuYjo/6/AMfioXVn629ANdhoWWl8y/AYbirXhj/++AYbisWfk//+AL' +
        'iknXUo309ALmmrZWp008AMchmVam/98AVajqVfi8/2ATakrWdo//8ALlnqYVp467AMjkoWWp5y8AVZjqVhj5/4AUZkpWgi1/4AMekmWXq/46ALkopZXp37/AMcinVei40/ARakqUhh1/4AQd' +
        'joWei41/AKjnqXZo5w/ALnkoWbm4r/ATckpXig304ASdjpXgh45+ANikoYcm6s+ALjklXZo/u+AMbimYgj8x8AUakqYjk5/9AUblpZij68/ALhllZco/w/AKjmmabn70/AMajlbij74/AUZm' +
        'ocliw6/APclmcim5//BJimlces/3/BJinnbht/0/BJgmqclu///ANhmtckt/4/AQinzcnu/0/AQjm2csz/w/APulzju2/t/ANhrs5v15r/BHev05y6/6/BGgxtr09/x/',
        'ABnzVv/E/OVAAlwQrAA6MRABlwNvEA5NWAClwN0HA5MVAEmxO3JB4MUAFuyP6KB1PZAG2yQALCxVcAG9xQHMDzWfAHExPHMC4TjAHavMzF8N/tAJcwQp8xLzyALdyXp7yZywAJexXp7ya3wA' +
        'HfvUm3sH1uAGetUjypEujAJexYo2w03cAIfyYp6vj7UAIfxWm3sK3QAHdvViynAnNAIdxXl0r2sMABcwTkupzvMAEexWkxq3wQAGduXgvl5lLAGbuVetkzlJADcyVjwrvtRAEdyXixry1QAF' +
        'fvagvnyxNAEhsaeskviGAGbwchyrvZPAGayai2t+OOAHcyek1w5gTAEftdgvqzsPAEbsaevq2wNAEbyaizwA1NAFayci2v//NAFcvfh1u2IWADftdgvrwcRAEayfk1x7dQADYydi3w+eMADb' +
        'ygk5x8XUABiuik5x5AWABewim7z5IWADa0hm738VVAEZzfl606TTAEbygl6x4NWAEbwfj3v5FWAGazgk5z7RXAGY0ei402WOAGZzfi300KNAEbwfh2w0AQACbtbdvpws3AHZ0eh1z6fPAIX0' +
        'df3w50GAHYyfg2v3yNAEauef0uyqQACZsabvoulIAEZtceyrzi9AFYudgys5XFABWpYbtn4QKA7TkIWkbcOAA4SiEWjcaS/A7zkMY/ra0EA6zlPf0vatIA41luv34fcS',
        '3AJyAFsAEoAEmAEkAEiAEiAEjDElLEhOEaRGdUGsYEvZEaXIRcGngFwgFXdKHfETjJ2mJtiIIiFQkJ3oL3rIggKHjEckJ3oJxkJJiGLjGxkJ3mKaeKHiEejIxiFmfFQiGSiHmjEugEdeILgE' +
        'UgIwgGzgHZbJJdEceHvcEqYFgWGWWIOUFJQENLHbIKpCHxAI',
        '4Ae2Ae1BezCeyCewDevDetEfsEfrEfqFfpFfoFfnGfnGfmGfmHflHflHfkIfkIfjIfjIfjJfiJfiKfiKfhKfhLeiLeiMejMfjNfkOflQflRflSfkTfjTfiUehUefVedVecWeaXdZXdZXdaYd' +
        'dZegZekaeoafsbfubgwbgwbgvbgsbgmbggagabfVbfSceQdeRdeVeeaffhffnggsghwghxgiwgitginfigfhXfgNfgFffAffAgfAgfChfJhfTifeigpjhxji2jj4kk3jkzjktijkhiahhQhg' +
        'IhgFigFigIjgQjgbjhnkiylj7mk/mk/nk/nk+nk5mkykjqjjgiiVhhMhgIigGifIifMjfTjgcjgmjhvki3lj8lj+lj8lj4kjwjjniichiRhhJhhFhhEigGigLigTigejhojixji3kj6kj7kj' +
        '5jj0jjtiikhiaghQhhKhgHhgGigJigOigVigeiglihriiuiiwiiwhiuhiqgimgigghaghVhgQhfOhfNhfPifSifWifcighigmihqihthiuhiugisgiofijfhcfhWggRgfNgfLgeKgeLgePge' +
        'Ugebgfjggqggwgh0gh2gi1gizfiuehoehgdgZdgSefNeeKeeJeeLeePeeVfebffhffnfgrehuehwdiwciuciqbiobhlahiahgahdagbZgYZgWZfTZfRZfPYeOYeMXeKXeJWdJVdIVdJUdKTd' +
        'NSeQSeURfYQfbQgfPgiOglMhoLirJitHjvFjxCk',
      ),
      register(702.0,
        'AYjv4y/uAZgp2n8vATgp3n7xARen0mzxARerzp7uAQepzn4wAPel0m0yAOdk1l0yANek4nw2AQfmup/wAPhuvw/wANeqvqzuANetypuwARhlpv11AOomrr52ALjrunx0AMqloq3uANhhmozr' +
        'ALpiposxAMrjms3wAOijlr1sAMpkloywAOkkjp1wAThjZ51uANjimqyzALphlny4AQggW4x0APgfhu5yALndks0yAQffcwx2AQhfZ14sAMmglt4xAOjfgvy2AYgfarxwANlgkv03ANkmmr3y' +
        'ATgecsv1ATiec211AMfdrz5zAPmfir06AThdc70xANkcpy6vALknms9uAXfgcl0uANlhms6uALfhpw/tAYdhcozvATigdy2tANfiy32uANmmfr7xAVfjcn3vAMknty1wANjnqu4tAOggep3v' +
        'AMem6u10ANck0oyyAOdoxjzvANdrvkzrAMhqyjwsALgs0jvyAKdp+j59AMbj2r4vAOkr5u8wARql/w1v',
        'ASlBaE2XAFp/lF5jACt/tGCoAAu/tEJnA/u+qBFiAAu7pACgAAu4o9AgA/u2o7BfA/u0k5CcABtjg4GUADukf0wWADvufx1bAGv8Zx2fANoFPx2dANpHStyWAJvIRqxPALnGNs0MANjGOs2O' +
        'AMpHPp0OAMnFNs1OAOjFLq3RANjDMozMAOiFRt3PAQiHUw+cAOlITt2UAOlKRr2TAQhIPuAfAQkIMt9SANmJLnyMAPgGKp6VAQjGNs6XAMpFNowPAMgCOlzOAMeCPT0VALrERtzXALuIXs3W' +
        'APnKanDiAPqHXq7cAJxDSsuTALqDSrxVAOmEVm3YAKr+SlsJAJrCUnxOAMlFWj7YAKrFUl1SAHuJVo2QAMjHVo6aANkGUmyXAHwGRqzPAIqGPpzKAKhFSgvPAHpGShtIAHqGOmsKAJlCMipS' +
        'ACs5MmxVA+u2lr5eA9s0it2cA+svewtYA/tsf0qXAAxxh6tZA+y9l80SA6yDM8QOA2xEPZRQAwszUQLX',
        'KAJKAJLAGSAEVAEZAEgAFnDIsIKiMGYNEqVJtZUKZIYcHwfKYeEfdG4iHiiIUgEqkKhjHKjImgJyjKKeHagH5jGXfIUhG1lIVfJKkIidJujLKgKQjJ5kEdfKMjH5lGqiMKkJpfL0jLKjIKlL' +
        '5kFUgLKjL1jJogKLdGsdL0aJnYKYVGNSFLRGUOHjFK1AK5AH',
        'AAeAAeBBeCDeEEeGFeIFeKGeMGeOHeQHeSHfTHfUHfVHfWHfXHfXHfYHfZIfbIfcIfeJffJfhKgjLglLgnMgoNgqNgrOgsPgtPguQgsRgoSgjSfdSfZSfYSfZTfdUgjVgnWgrYgwZh0ahzah' +
        'uahkagXafNbfHbeFceJdeQdfadgkdgtehxehxfhufhnfhfegZegVegVegZeggegpfhxgh3hh5hh5hi0hhshhkhhcggWggUggWggagggggmhhrihuihuihpigiigYhgPhfJhfHhfLifShfchg' +
        'nhgwhh1ih2ihzhhrhhgggUfgLffIgfLgfRgfbggnggyhh5hh7hi4hixhhlghYfgOfgLggOggVgggggrghzhh2ih1ihvhhkggWggHgfAgfAhfAieBifKhfWhfjggtggyhhzhgvhgnggafgMff' +
        'BgeAheAieGieRhfhgfxgg8hh/hh+hh4hhsghefgQffHffHgfNgfYgfngg1gh9hh/ih/ih4hhrghbggLgfBgfAhfEifNhfbhgqhg2hh8ih7ih1ihohhXhgEhfAheAheAieAieMifdiftig6ih' +
        '/ih9ih1hhmggVggEgfAgeAheBieNhfchgrhg2hh6hh4ghzghpfgffgVegPegNegRegZegjegteh0eh4dh5dh1cgybgvbgsbgoaglaghZgdZgZYgWYgTXgQXgOXgNWgMWgMVgNVgOVgQUhSTh' +
        'VShYShcRhgQhlPhpNhuMhyKh2Ih6Gh9Eh/Bh/Ah',
      ),
    ],
  ]},
  // f3
  {lead:true, vowels:[
    [ // a
      register(264.0,
        'CGRUmrow1s9/73zzv36//3EIELXchkluatugopx02///EJFJUbghimdopilruu1//+EJGHWceghncmnhiopuz+/4DJGIZbfkgkfnohjpnwx//5DJGJWaenfjgjukinmxw//8EIFJSYfogmlg' +
        'sojnn0y1/9EIFIQYgnhljhqnflkzx2/+FIFIPXflgkihqoejjwvy//HHEHOYejfgagoldgiuv2/3HIFGSadjccUhpjegxrp//2HIFGUbcicbTingcfupp//1HIEGRacjcaUhogeeton//6HJ' +
        'EGUbbhcXVklcbdqkr//2IIEHPZbicZWileeerkl//3JIDHOabhdZYjlfedqlm+/0JIDHPabidYXilfedskl//2JIDHPaagcXWikecbpjm/8yIJEGTbbgcYWhmebaojq//yIIDHPacicZYilh' +
        'dcoko//zJIDHOacidbYiliefnjn//+JIDHOacidbYjnlegmio//8JJDHRbchcYYiphakkht//1IJDITbcfdXZllfbomfx//rIJDISacgeYZlldcnlg0//uIJDIUcdidYXinhblkgt//0IIDI' +
        'RcdidaXjnhcmkgr//4JIDIRbdjdZXjmhdpjgs//1JIDIScdidZXingamjgs//1JIDIObdiebXkmkemkho//5JIDINadjecWjlkdkjhm//4JIDINaejfdVjmjcjjil//8JIDIOaejecXjmlel' +
        'ljp//5JIDIQbdjdbZkmkdpkhq//3JIDIOaejdcYjmkdnkio//4IIDIRbdjdbZknkcmliq//3HJEHNZdiegUhnlfmnnn+//GIFHMXcifgUktmchpom8//FJFINXchglcesmckpol4//FIFHQZ' +
        'dhdlZfnjetonp//7FIFIRaeiekYhnljnnmt//8FIFIQaejflZfoleqnoq//7FIFHOYdjhlcerlcqnmn9/3GIFHPYdjejXfnkdnmmn//4GIFHPZejfjYfokconmm//2GIFHQafjeiXgmkfmml' +
        'p//2FIFHSbfjdgVhmjjmmjq//5FIFGTbejcfTglhgjliq//4FIFGPZejehWgmkftolm//zGIFGPZekfhXhpkcomll//1HIFGQaejefUgljgjlko//zGIFGTbejdcThmhgjkit//yGIFGVbej' +
        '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' +
        'sadsZdtYctXbtVatTYtRXsOWrMVoJSkGPfDMbAJ',
      ),
      register(543.2,
        'BGjpnvj1//xBGmrowo1//3CFrtp1p7//6CFjplsp4///CEfpluj08/5DDcojkcx92xDDdmgibw05yDDcmeiavw41DDbmbiZtr91DDZmZiYqm+1DDYkYjWri/zDDYkZjWrf/zDDXkagVod/zD' +
        'DXkZgUod+yDDXkZgTod90DDXiYdSnd6xDDYiYcUnezwDDXgXbUnevtDDZhXaVngvwDDZgWaVnfv1DDWfWcTnbxuEDVfWcRna0sEDVfXdRobzrDDWfWbVodvtDDXfXcVoftwDDVfXeRpbyqDD' +
        'VfWgUqZ/nEDUfXeQpbxpEDUfXbRod1qEDUfXeQnb2mEDUfXfQpb6mEDUfXdPqb5mEDUeXcQod6pEDUeYdPpb3mEDUeXePqb1mEDTeXeQpb2qEDTdXdPpb1pEDTeXePoc2oEDTdXdQne+qEDT' +
        'dXdPrdyoEDSdYfQqdynECTeYfQrd0qECTeYfQqd2oECTeYeQrf1oEDTdZfRqeyqEDSeXhTqctpECSdYfSrexrEDTeYfRpg5tEDUfYgRpj3tEDTdYgSrgyoECSeXjTqevmFCTeZgRskyrECUg' +
        'ZfRpo5oECTdYfRrk0pDETaWbXuintDDTdWdXsjorFCSdYdRristEDTiYaPmn4pDDTjabRno6sEDUiadQpn1uEDTeZhRulztBGUcZcV+t74BIWifkq94t3CEWrsnhw2o0',
        'A+ZdxkyzA/nA7TeujrvC7dA6LftimtC+cA6JeshluD9HA7MdtjqxF9PA9Qewnx3IDcA/Thzt7ANLpAATk2w/ERNxA/Rl2x+EQHzA9Pm0v7DP2xA9Om0u6CRzyA9Om0t6BU+yA+Pm1t+DaZ0A' +
        '+Pm2t/Dco2A/Qn4vBFgq6A/Rp6wEIlu/AATr7yHKrvCABUs90KNxxGABUu+1NP3xKABUu/2OR4wMAAUt+2LQ0vMAATs91JPzvNAATs+1JP0wPABUu/3NR4xQABUu/4NS4zPA/St92HOw1JA9' +
        'Qs71DMr1GA+Ss92INw0LA/Tt+4LP1zPA+Ss92IOx0MA+St92HPw4MA/Tu/5KR08OAAVvB7OT36RAAUuA7MT1JPAATu/5JR0INAAUu/7KT2KNABVuA8LT3NOABVuA8LS3ONABVuA9MS4PNABU' +
        'u/8LT3PNAATt+6IT2NNAATt95GR1MMAATt96GR0MMABUu+8KT3ROAAUu+8IU1PMAATt97CSwLIAAUt+8FS0NIACVw/+KU6SLADVwA/MV8VMABUv+/GT1SKAATt8+AQuNGACUu+/HS0NMADVw' +
        '//KT6OOABTv8BGSzGNA/Pt4B2NnACA+Or2/1JmA/AARq489MqCEADTt++KR2FQAESt+9KQ4ANADRs67HP19JAAOo152Kn7+A/Klw0sJbB4A+IkvyokWI8ACFjtwvMkE/',
        'oAIzAE4AF2AFuBGkDKeHMdLMhQLpVFoYGoaHiaLjbLicLfcNabLXbJRaEUbGcdMgfOfgOXeJXeJliLthEliKiiNnjJojIkkMejPikNkkMgiOfiPgiPcgOfhPjiMiiNijNbiNeiOmiJfiPWgJ' +
        'SfFcgOmhJYfMPdEdeO3dJseNZcQMYIKYHXZRqYR4UN4GM4AP',
        'oAWrAXuAXwBXzCY0DY2EY3FY4GZ4HZ3IZ3IZ1JZ0KZyKawLauLasMapNbnNbkObiObhPbgQbfQceRcdRcdSceTceTcfUcgVchVckXcnYcpZcpadpadpadobdobdobdpcdpcdocemcelcejce' +
        'ideidejdejdejdeieeieeieeiefiefhefgeffefeefcefbefadeZdeZdeYdeXdeWdeUddSddRddRddRddSddUdeWeeYeeaffcffdffefgfgggggggggghgggfggeggcggZgfXfeWfeVfeVfe' +
        'XfeZgedgfhhglhgoigrigtigtifsigqigoihlihjihiihhihiihkjhljhmjinjinjinjiojiojiojinjimjikjiijigjifjiejiejifjigjiijiijijjikjikjijjiijihiigiigiifiifii' +
        'fiifiigiigiigiigiiehidhhchhbhhchhdhhfhhgiihiiiiijiijiijiijiiiiiijiijiijiijhgjhfjhcihbihaihaigbigdihgihiihkigmigmigligjigfigchgahgYhgWhgVggTggSgg' +
        'SggTggWggZhgchgghgjhglhgmhglhgihgdggYggTfgQfgPfgPfgQfgTfgXfgdfhjggpggwff3fe8fd8fd2fdsfenffjefeefZdgVdgRdgPdgMcgKchJcgJcgKcgMcgPcgScgXcgbcggbglbg' +
        'qbfvaf0ae4Ze8Yd/Wd/Vc/Tb/Qb/Oa/La/HZ9DY',
      ),
      register(720.0,
        'ARug18s9APxkw/v6ALmks/9vALiks/4zAKhks/8wBJgnv/2xBJmsv8t3BJlp15t7AKki60w/BKhY2sw/BJic//z/BIhd2/r/BHhd19p/BHfbx/k/BGebx/k/BGdcx/k/CFdcv5j/CFect2i/' +
        'CFbat2f/CFaZu2e8CEbaryd/CEbarxe9CEccowf/DDbcowf/DDcboxg9DDccovf8DEcbovf8DEcbnwe6DDcbnwf6DDccnwf5DEbanxf1DDbcnyg0DDbdozi2DDbdnzi2DDbdnyi1DDbcnzj0' +
        'DDbdn1k2DDcfn0m3DDcfm0l3DDbdm2k2DDbdm0k1DDbem0m2DDacl1l0DDbdk2m1EDbfm0p2ECchl3z3ECbfl2r0DDZak7qxDEaZj/pwDDcem5syDDdgl1xzDDabk3suDEZYjzrtDDcel4tu' +
        'EDelk6r6ECbhl4yzDDafl7vvDDZdj7xtDDZci/vsDDagj4ytDDbjl4xwDDdio/1yCEew0//2BIsmuw8x',
        'AD+LrprmAB1U3oq8AA2f/93FA/3kDHFJA/4lHJMLAA4lKHTMAB5TM9UJAB7KIyUCAB7FCwR7AA7EDyNoAB9Gc0IvAD+KkSF5AEBNqdG9AFCOriI/AGDOrlKuAGEPuuLoAHFSzxNlAIHU30Qi' +
        'AJJU31QhAKKV40RiALLX82RiALLZ/6TlALLcE9VoALLeF/XrALLfGAZsALLgFAZuALKgFAZuALKgEAatALJhEAasAKJgDAasAKIfAAasAKIfBBbuALJfCEdwALJfCEdwAKIeBEdwAKIdADev' +
        'AKIeAEevAKHhDHgyAKHhDHgxAKHfAFgvAKHgBFgtAKHgBFgsAKIf/EgqAKIfAEgqALJgDHitALKgEJmyALJcBJjvAJIW4HdpAIHV1IbpAJHZ6GguAJHb9HjvAJGV2MeoAIGTzTalAIHV5Din' +
        'AJIbADusAJIa+DppAJIW4AhjAJGT07afAIGRy0WcAIFTz4YdAIFa46jiAJFg85yrAKEgBM4yAOF8MSdl',
        'hAGtAG2AG5AI5AI3AHtAFiAHaAJNAJYDKfIGhLGfNHfPHhSGkUFmYEiYGhaHicHidGlgFlhEmhEkiFiiGijHijHhjHehJgjIijHhjHhiHfhIfgIjjGijHehJfiJgjIdhKehJkjGokEjhHWaO' +
        'VWPfbIkbFZWNSROhWIsWEjXHeUKYRNXPObPMiSImPFnEFkAI',
        'hAWkAWnAWqAXtAXwBXyCX0DX2DX4EY6EY7FY8FY9FY9GY9GZ8GZ8HZ6HZ5IZ3IZ1JZzJZwKZtKZqLZoLZlLZiLZgMZeMYcMYaMYVMYRLYPLYNLYPLYRMZVOZYPZaRZcSZeSafTagUahUahVb' +
        'hVbgVbfWbfWbfWbfXbeXbfYbfYbfYcgZchZchachaciadjbdkbdlcemdemeemeeleekeejeeieeheeheehfehfehfehgehgfigfihfihfihfihfiifjifkigljgljglkglkglkgmkgmkgmkg' +
        'llgllgllgklgklgjlgjlgjlgilgilgilgilgilgilgilgimgimgimgimgimghlghlgglgflgekgekgekgflgglgglghmghmgimgimhimhimhhmghlhhlhhlhhlghlhglgglgfkgfkgekgekg' +
        'fkghlgilhjlhjlhjmhjmhimhimhhmhglgflgelgelgelgflgflgglgglhglhglhglhflhelhdkgdkgdkgdkgekhglhhlhjlhkmhlminminmiomiominlillijkhgjhcihZhgWfgUegTegTdg' +
        'VdgXegafgdfgfgghggjghkghkghjghgfhdegZdgVbgSagRafSagVagYbgcbggcgldhodhrdhsdisdiqdindijdhichhchfchebhcbhbbgaagZagYZgXZgXZgXZgXYgYYgaYgbZgdZgfZggZg' +
        'iYgjYgkYglXgmXgmVgnUgnSgnQgmNgmKflHfkDe',
      ),
    ],
    [ // e
      register(271.2,
        'BIhvtuojxu0585ty055555CEUmnfYVaahtvthmqrvvvvDEWjjdXTXWcqqnfkjqwwwwEDXhhbTOXVcrqkejmp1111EDXfhcRMZXerrifkqp2222DEXfibRMZWdqqhejpo1111DEWghaRNWUbp' +
        'pjdiqmzzzzEDWggaRNWUanoibgpn0000EDXggZQLVUcnpgbenq4444EEahfXMIYYfpobdhm0////FDaieWNIaagppceok5////FDaifXNJbbhpqdenj5////FDYhfXNIabippcfnl9////FD' +
        'YheWMIbaipnbdmo/////FEYggXMHZbhpnadmm9////FEZhfXNIZbiooaclm9////FDZhgXNIZbipobdlm8////FDYhfXNIZbipobemo8////FEYhgYMHabhqodemq8++++FEXhhYMHZahqnd' +
        'ckp89999FEVgiZMHZYgpoddmq9++++FEUgjZNIZYhpqeenq9////EEVghXNIYZiqncenq8////EDWheWNJXZkspbfms4////FDXjdVOLWXlrldjku3////FDXjeVOKWYkrkekhu6++++FDXi' +
        'fWOKWXjqmeijv7////FDXjfWOLWXkrlekiu69999FCXjfWPMVXltjgnjy8++++FDXifWOKUVjrlfmkx7////FDXihYOJVXjrlgioz/////FDXihYOJVXktmgjny+////FDXiiYOKWXjtmhkp' +
        '1/////FDXifWNJVXjtmenn08////FDXifWOKVWjtldmly6////FDVjeVOMTUltjekjz4////FDUifWOLUVjskeljy48888FDTigWOKUVjtjekiy68888FDUghXNJVWgpkdljw37777FDVghX' +
        'OKVWhpkdljx47777FDVhhWOKUVhpkdkjw36666FDVhhXOKUWhqkdljx47777FDVijYOJVWgpkdklv45555FDVilZOJVWgqndjls47777FDVjmZOJWWgqmdklv37777FDWjlZOKWWhrmdmmw4' +
        '7777FDWjkYPKWXiqlemmy37777FDWiiXOKVWhqjdmjy37777FCWihWPLVWjsjelkz39999FCWigWPMUVluhejiz39999FDVijYOJVWhpjemkx27777FDWjkZOJVXhpjelkx37777FDWjiXOK' +
        'UWipiemkz3++++FDWjhXOKVXjqhemjz3////GDWkkYOJWYipienlz5////FDWkmaOJWXirlgop09////FDWkmZOJXYislgopz9////FDWkmaOJXYisnhos09////FDXkmaOJYZhqlhprz8++' +
        '++FDYjfVPMXYksjjpn4+////FCXibUQQVXvpflrq+/////EDTfXQORXbqsoryz//////CESllmeZed25z475//////ATix3xlfolt/0uxs38////',
        'AhqNtOhkFWf8b8KTs+9baFAiqLrNhjDVg9f9MWtACdaCAhqNtNjjEWhAjCNbvEEVoJAfpPxNhlFUjGnEOhzGKS4RAcmOxLdjCOgHlBKfy/RSz+AblOxKejCPgHkDLf0BRpy+AbkOvJehAOeD' +
        'e/Hbv9Klt8AajMtGce7Ka9X3ASky/EhzAZiMvHce7Ja+Y8/Rmt99k2AZkP2NfkDRwSzIRf93+w9NAZlR4OflHV0W1LXo9G+y+SAZlQ3NdkFSyUyHVq6E7v7RAalQ3NdkFRxUyDTr4F+v6QAc' +
        'mP4OdmGRxV0CSs3VAv8RAblP3OdkDOuRuANn0U5p4HAalP2NcjBNtPuAMm0T3p2IAZlP2MbiBLsNsALk0S0n0HAalN2MZi/JqLp+JiyQylzEAakM1LXh9GnGm6EcuKrit5AakL0KWg7ElCj4' +
        'CarHndq2AbkLzKVh6DjAj2BYoDmYq3AbkKxJSi5Bh+h0+Vk+iPkxAblL1NTn/EmDn6DcqImgn+AboN5SYuHPxU1DPt3iDxzSAboO6SYxHR0Z4CRt4iCwxPAanN4PWuEOwW09LoxczqqIAanL' +
        '3OUqAKqPt2DipSvimFAamL3OUrAKrPu2FjqUxioJAamL3NTr+IqPt0FhpTwhmGAamK2MSo9FnKow/emOqbiDAalJ1LSl7DkEis5ZgJjVf2AZkJ1LSl6CkEit4YfIjUf0AZlK2MTm7DmGju4Z' +
        'hLjUg7AamK3NUo+FoKny+cmQiZi/AanL3OUq/HoNq0FdoTodi+AboL3NUs/HpSt0JeqVnii9AdpM3OXvBJrUw3NjuWrnpDAeqN4QYwEKsWz6QmwYtruNAdpM3OVrBHnJq0JgpPhioHAcoL2O' +
        'Up/FlInzHfoOhfnEAcoL2NUp+FlHmyGemOihnAAcnK1MUn9EkFkwDbiLfgk7AblJ0KSk5BiBgs7WaFaagwAbkIyIRi2/f9dp2RWAWSaqAajHyHQg08c6bm0OS8QNWqAajHzIPh18c8bl2OS8' +
        'OOXrAakI0JQj39e/dn6RV/RSbuAalJ1KRl5/gCfp+UbEUWg2AblK1LSn7AjFisDVgHXYi6AamK1LTo7BkHktFXhJZZj8AakJ0KRk4/gAfp+TZDRUe2AajI0JQj2+f/dn7SYBOQaxAakJ1LSl' +
        '5BiCgqAVcEPTd3AalJ2MSm7CkEisDWeHNUd7AakI1KRi3/hAfo8SWCMLW4AaiGzHPez8d6ajwMP6R8S1AZiFyGPcx7c4XgtJN2V5PvAZiFyGOcx6c3WeqIM1U4MsAZjH0HOe07d6ZguNP5PC' +
        'RxAYlM4LPm7/eIinCUV+ILY5AXmT8QRy+Lndu1ScUAPVR+AXnU/QRx6VxWs6UhxJWqK6AZsJ+QUusazUm5PixZZsQvAbv88XZeoe1ik5bm6pUqnz',
        'IAXICRIIQIPQJVJJWHIWLIXMMaLecGieGgeEhfGkgLegEggEfhEfhEahJZgKSdMOcGacKleLwfIuhJmfLrhJtiImgMffHdhGcgFhgGogNugGweGveJhdIheGieGgeFZeKUeNWgNahIchGfgE' +
        'khJpiMdgIbhHfiFhiFbhHWhNWhNWhMchOrfY3aY3MT3AdkAY',
        'ACRAFRAHSAJTALUANUAOVAQWARXASYATZAUZAVaDWaGWbIXbIYbJYcJYcJZcJZcIZcHZcFZcEZcEacDacEacFadGbdIbdKceMceRdgXdhbdieejgejhejieiifihfhhfhgfhgfhgfigfiggi' +
        'hgjjgjkgjlgjkgkigkggkeglegkfgkggkggjggjggjfhjfhjfhjfhjghjghjfhjehjdhkbhkahkZhkZhkZhkYgkYgkWfkUfkSejQejOejOdjOeiQeiTehXehaehcehfehiehlfhnfhqfgtgg' +
        'vggxhfyhfxhguhgrhgoggmggmggngfogfqgfrhfshfthetieshesheqhfohfmggkggigggggfggfggeggeggdgfcggcgfcgfcggdggfggggghggiggjgglggngfqgfrgftgfugfuggugfuff' +
        'wffxffyffxfgvfgqfgmehjehhehheghehhehhfhhfhhfhifghfghfghfggfgffgefgdfgbfhZfhXfhWfiVfiUfiUfiUfiVghWghWggYhgZhgahfahfbhfchfcgfdhfdgfeggfhfhhfihfjhe' +
        'khemhenieoiephenifkhfghgdhgbhhahhahhahgbhgdhgehffhggighighhghifghfehgdhgbhgZhgYhgWhgWhgWhgWhgWhgVhgVhgWhgWhgWhgXhgYhfahfcgfegfigfmgerfewfe2ed9dd' +
        '/cd/ad/Zd/Yd/Wc/Uc/Sb/Pb/Ma/Ka9HZxEXlAU',
      ),
      register(545.2,
        'AbYbjvr7///AVQUetny///AUQUXmhs9//AVSWXlju8++AUTYaomz///ATTYcplz///ATSXdrn1///ASPUeuo2///ATNRZrly466BSLOVlguz11BSLNRgcryzzBTMNPdZoyzzBSLNOcYotwwB' +
        'TMMOcXmtvvBTNNNaXmqttBTMMNbWmnppBTKLPcWnlooBTKMPddjcffBTKMPebkZddBTLMOcaiXbbBTLMNbajYbbBTLMOcalYccBTKLOcclXbbBTKLPedoXbbBVKMQfetZddBUKMOdeoYccBT' +
        'LMNablZccBULMObanZddBUKMPdeqZccBUKMOdepYccBTLMNbfmXbbBTMMNbgmXbbBULMNbgnYbbBTKMOchoYbbBVJMQfjvaddBUKMOeiqYccBTLMNbemYccBTLMNbfnYccBTLMMbemZccBTL' +
        'MNcdnYccBTKMNdepZccBTKMOdjpaddBSKLNcfoaddBSKLNccobeeBTJLOebobffBTJLOebsehhBTJLNdatehhBSKLMbYrhkkBTJLOeZuikkBSJLNdYsillBSJLNcXrjmmBSJLNcXrkmmBSJL' +
        'NdWqlmmBTJLOeXrnooBVJLPbVqoooCSIKMcUojmmCSIKMbUohkkCSJKMbUpillBTJLNdVpknnBUJLPcWooqqBXKMUbWkvvvBXLNWgdn6++AYQUfss//++ASYecrpp100',
        'AGwur5IGVqwAHtmm2CGWfuAItmm2FHXe2AHtmmyGHYf2AHsno1GJdg3AHtrr4HOou6AHtsr7GQs89AFspo8COpAHAEtpo/FPqJTAFuqsCMWyVlAGxuwFUc4gxAI0x0JcjBl6AI1y1LfnFl9A' +
        'J3z3PkrJoDAJ304QmtMnGAJ415RnvOpHAI305RmvMsFAH2y4PnvKuEAH2y5OuxIuFAH3y5PwxJnHAH3z6QvyKlIAH3z7RszLnIAG3y6QqzJrGAG1y6RpyGtCAF1y6UryFuBAG2y7SrzHqDAH' +
        '308Tq1LmHAH409Uq3NrKAG3z8Tp1KwIAG2y7SnzIuGAH3z7Rq0KnHAH3z8Ss1MkIAH2y7Rq0KmFAG1x5QmxGp/AEzx3TkuCn6AEzw3OjuBk5AG0x4NjxFe+AG1x5NjxHd/AG1x5OjxHd+AG1' +
        'x4NivFi7AEzv2LhsDi3AExu0Jep+exAExtzHbo+exAExtzIbp/gyADxtzLcq/gxAExu0NcrBiyAExu0LcqCizAEyu0KcoDj1AExu0NcmDk0AExtzLbkBizAExtzKai9izAExszKah7jyAEws' +
        'zOae4kyAEwtyVaa2kzAEuswXYUykyADuqwOWWwlxAEwsyLab1p2AFyu1Pec4u7AFxw1XeV4x9AGxy2ceR6zAAIy14dhSA2CAIz37ejTH5FAFx24cjTWKIAKvwiJO6bUg',
        'KAHKAGKAFKBFKCEMCEZDJgJHkNFjSGdUKXWLWXLWZLRZHUaKddMgeKheKbdOZeOcfOfgMkiIojFihKYgObhOiiJjhJbfPagPegMigJqjEliIdfNdgNbfPfgLkgIlgHieKjgJmhGojFkjIgiL' +
        'lkHjkIijKijKjkJomFunEjkLgjNilLnnIwoI6qN6qK6YI6AP',
        'HARHBRGDSFESEGSDHSCISBJSAKSAKSAKSAKSALSALSALRBLRDLRFLRHMRJMRMMRPMRTNSWNSZOSbOTdPTfQTgQUhRUiSVjSVkTWkUXkVYkWZjXZiXahXafYbdYbbYcZYcYZcXZcXZdXadXad' +
        'WaeWaeWbeWbeVbeVbeUceSbeRbfRbfRcfScfUcfWdfYdfbdfdeffefhefhffgefgefgefgffhffgffffgdfgbegZegYegYegZfgZfgafgbfgcfgdggeggeggfggggghggjhgkhglhgmignig' +
        'nifnifmigkhgihgfhgdggaggYggYggYggZggbhgehgghfhhfihfjhfjhgjhgjgghggfggdfgbfgZfgZfgZfgaggbggcggdggeggeggfgghggigglhgnhfphfqifqifpifnhflhgigggggegh' +
        'dfhdggdggdggdggcggbggbfgbfgbggdggeggfggggghggiggkgglggmggmgglggkghjfhjfhifhifhifhjghjghkghlghmhhmhhnhhoigoigoignigmiglihkihiihhihghhghhhihiihkih' +
        'ljhmjhljhljhkjhjihiihiihiiiiiiiiiiiiiiiiiiiiijiijjikjiljinjhokhqkhskhtlhulhtkhqkinjjjjjijjhjkgjkgjkgjkgjkhjjijjjkjkkimkinkiplhrlhulgwmgzmf2me5me' +
        '8md/md/mc/lb/kb/ja/ha/fZ/dZ/bY/XX/TW8NV',
      ),
      register(721.2,
        'AQakv044ANYlv/zzAMWkt/55ALVkt/43BKUlt//8AKUnv/+7ALVlx//8AMVk4/87AMVg0///AMUdt9uuAMTds2lmANSanyjjAMSap0ijALRbr0iiBLRbqzhiALRapyhhBKQaoxhiBKRZq1jj' +
        'ALRXp3iiAMRWn8hiBLQYp1hiBKQYo1hiBLQXn5ghBKQYnyghBKQXnyghBLQXnyhiBKPYlyijBKPXlxijBKPXmxhiBKPWmxghBLQWmyghBKPXmxhhBKPWmyhhBKPXmxiiBKPWlyiiBKPWlyjj' +
        'BJPXkxkkBJOXmykkBKPXlzkkBKQWmzklBJPYmymmBJPYnzlmBJPXm0mmBKPXm0mmBJPYmzooBIOYlzpqBIOYl3qqBJPXn2ooBIOYm4rsBIOYk3ttBIOYn4rrBJPXl3ppBJPWl2qqBJPXl2ss' +
        'BIOYm3uuBHOZl2vuBHOZm2ttBHOZm2vuBHOZm3vuBHOam320BHObm4/8BHPdn854BJTq3/77AMXmx320',
        'ASVNyw7OARXT5y+pARbbA9I7ARceD9Q/AQaeD1TBARZaBIQDARYVAIbCARVP5Nh8ASTKqiCzASULppGvATWPtvJzATWQuzN3AUXRw1Q6AUZV14S/AVZW37VJAUZX48XiAVaa8/aoAWcb9Bfp' +
        'AWcb7BhjAWdd+DkiAXfgFPnhAXfiHSqgAYfiHTqiAYgkLVsiAYglLVucAYgmNXwaAZhoRayeAZhoRbydAZhmOZxjAYglKYvsAYgkIYuvAYfkIYuwAYfkIYtvAYfjGWttAYejFVssAYfkJXtu' +
        'AYgnOcw0AYflMav1AXdiDVs2AXdiDXs3AYekKcv6AYekJcv5AYdiEXt3AYdjEWs2AYelKXu5AYfnNbx9AYfnMaw9AYekHWu6AYemKXv9AYfnLYw/AXdjFRs6AXbg+No0AXbh+NozAXciCQr1' +
        'AXcjGTs3AXcjHVs4AXcjHWs4AXciGXs5AXcjGYt6AXdjGbu8AXekGesAAXfkFehCAXelGOyAAaf7/GaN',
        'cAIqAF0AG4AI4AJ4AHvDFlGEdIGbNGeSFYSIbVHjXEjYEhYEkaEiaEdbGccHjfEjfEffFjhEghFiiEmiEkiEiiEfjGejGgjFfjGejGciHfiGlkEijEaiIbiHikEhjFciHdhGjiEmiEkhEffG' +
        'lfEoeEhdFbbIabIedGhbFjZEkYEkXElXEnXEpWEpSEmGFfAI',
        'cBcgCcjEdnFdqGdtHdvHdyId0Id2Je4Je6Je7Je8Ke9Ke9Ke9Ke8Ke7Le6Le4Me2Me0NeyNevNesOeqOenPdlPdjPdgQdfQddQdbRdaSdaTdbUddVdeWdeXeeXedXecXeaXeYYeYYeYYeZZe' +
        'bZedaefaehbejbfkbfkbfkbfjbfibfhbfgbfhcfhcfjcfkcfkcflcfkcfjdfhdfgdffdfedfddfdefcefcefcefdfffffhgfigfkgfkgfkgfjgghgfggffgffhgghghhgihgjhgjhgihghhg' +
        'ghgghgfhggigiigjigligmigmigmigligligkigjigjigiigiigiighiggjgfjgejgdjgdjgejgejgfjggjggjggjgfjgfjgejgejgejgejgejgejgdigdigcigcigcigdigfighjgijhkjh' +
        'ljhljhkjhjjhhjhfjgdigcigaigZhgZhgZigbigdigfjghjgijgjjhijhijhhihfigeigdigcigcigchgchgdhgehgfighihjihkihlihmihmihnihmihmhhkhhihhhghfghfggfgghggjgh' +
        'lghnghoghogiofimfhkfhifhhfhffhdegcegbegaegadgadgaegbegcegdegeehfehgehhehhdhhdhichicijcijcijbijbijbikbikbikbikbikbikbikbilbilbimbimbinaioaioaipai' +
        'pZipZipYipXhpWhpVhoThnRhmPglMgjJghGffCe',
      ),
    ],
    [ // i
      register(270.0,
        'Ajv/3zsvyp262tqh/+9316APhwtodajhrsogps6///18AQmrokaWjekqlagn1//8w7APuqjjYTeakoiVef9/+0v5APtofhXRZgkhfWik//7yy8APrmegWRYikgcWkl8/3w07APqofgVQXgjg' +
        'cUgi5/4x00APnqhfWQXaiieSdd1/4zyxBOmpifWQXZfhdRcYt/6xsxAQjrmgZNZWmmfZXYj6/2vtBPirmfYOaTmoeWYXm//6upBPjqmdWObRhqeSZWq/6+vuBOirldWOcRgqfSaXr/530vBO' +
        'iqmdVNfRfnhTaWq/7vuzBOgqndVMfUimhVbXq//vvuBPgqodVMeZklhWbXt//wwwBPgpodULcZklhXdYu/8xuvBOfpodULballhXdZt/8xuvBOfppeVLbZklhWdYu/9wuvBOgpodULaaklfW' +
        'cZv/9ywwBOhqndULZakkfWbZv+8ysvBOgppeUKZallgWcav+8zuuBOfppdUKYbklgWbax75xrtBOgpoeULZalmgYccw73xptBOfpreVNaWlmjcbar/4yrqBOgpqeUNaWlnjbaZs/5xpsBNgo' +
        'odTMYYklfXZZs/9yruBNgopdTKZYklfWVXr/+yryBNgpocTJYYjkeVWXr//zoyBNeoteUKZXmmiVUWm//0quBNeoteUKaYmniWVXo//1ptBNeoseTJZYlmhVVXp//2ouBNfoqdTJZYkmfTUY' +
        's//xnyBNgoocSJYZjkdSTYs/9wkyBNgnocSIXYjkdSTXr//xlxBNfoqcSIYYkleSSXq//0nwBNensdTIWXklfTUYq//2otBNfnrdSIYXklfTTXq//0mwBNentdTIZXlmgTUXo//2mwBNenud' +
        'TJZWlmgTVXo//4myBNfnteTJYYklfSVYs//3n3BNfnteTIYZkleSVYr/+4n5BNfnsdTIYZkleRUYt/+3n6BNgnpcSIXZjjcQUYu/+0q8BNhnpcSJWYikbQUYu/+zq8BNfmsdTIYYkleRUXs/' +
        '/6n6BNgnqdSIXYjkcRUZu/+1o9BNfnteTIXXjleRUYu//6n7BNfnrdSHWXjkdRUZu/+3o8CNfnsdSHWXjleRVYv//6o7CNenvdTITVkleRVXr//8n4CNenudTHUUjleRVXt//6n7CNfnudTH' +
        'UWjleQVXu//4p+BNfnscSIXWjmfRVYv//2n4BMcoucTJWUnogRWXr//5rxBMfopbRJVYkmdRUax7/zl2BMfoobRJUWjldRUax8/zl4BMfooaRIUWjldQUYw8/zn5CMfooaRIUWjldRUYw7/z' +
        'm4CLfnpbRHVXkmfSVZu8+4m0BLemscTITXmphUYbr///s0BKdnwfbPWesuqtktv///1/BIg6xomctXwy2vw+z///5/ANm8sltYbokruwuupr/+/w',
        'AUypX3Qf+UwX4Naa9Ke7g5AU0qV3Tf9XxY7Tf8DPvdt7AU4qV4Wh6a0bBYk+HaBk0IAS5rU3Wg1Z0a/Vj7FhAj0MAQ0sSxTcwPzUzGYrtczVoBAPurQuPZtGvPt9PhnYtLg6AOtqQtNXsFqN' +
        'r8MdnWoGZ0AOsoQsMWsGnLr9MfrYmCUzAPqlQsLYuInLrBOnyKnCXyAQokQrJavHnNqEPw0IwCepAPnkQqHYwFhMpELpvHV8fkAQnkQrIWzEhMrGLmtDb2koAQnjPqHTyCfIpDJipscvdlAP' +
        'mhNoFPr/d+j9EbhudrKYAOlfLmCMj7b5c2/Ubthn/IANlfKkBKf3Z3Zx9QYsol6DANleJjAJd1Y2Wv7NVQqj4/ANleIj/JbzX1Vu7LTMph28ANldIj/JbzX1Vv8LSMph38ANleJjAJb0Z3Ww' +
        '+MVOri5+ANleJkAJb0a4Ww/MWOsi4+ANldIi/IazY2Vu9KTLsf06ANldIi+IaxX1Vu8JTKtez6ANldIi/IczX2Wv8KXMvfz6ANlcHh+Gd0V0Vw6KWLtfy5ANlcGh+FdzVzUw4KVIrey5AOmc' +
        'Hi/GdyW1Vw4KVHrez6AOndJkAJe0Z4Y06OYDvj4AAOndJkBLe0a4Z17PX0xk5BANncHi+KbwUyVx2JOsrdv4ANmcGh9JbvSwTw1IOtqar3ANncHi+KdwUzVw3JQ3rdt4AOndJlALhzY3az6N' +
        'XGwi0/APodKmBMi2a6b18PbL0j3GAPodKmBMi2a6b18PbJ0j3FAOodJlAMf0Y4az7NYAxi0/AOocIj/McyV1Xw5KU4ufw6AOocIk/MdyV1Yx6LV4vgw7AOncIj/LfyU1Xw5LU3wgu7AOobHj' +
        '+KfxU0Wv4JT2wfr6AOocIj/LfxV1Wu4IU4wfp8AOocJkALfzW2Xu5IV7xfpAAPpcKlBMi1Z5av8KZC0kqEAPpdKnDNl4c8cx+NeL5puMAPqdKnDOl3d9cx/NfM7svMAPpdKmCNj1Z5av9KaF' +
        '1prDAPpdLnCNl2Z6cw+LcH2qrGAPpdLnCPk2a7dyAMdK4suIAPpdLnCPj1Z7dyAMdK4svKAPpcKmBPgzX5aw+KZH2ptEAOpbHj/OcvU0Vs4GSAwgq8AOobHj/OcvU0Vr4FSBwgp8AOpcIk/O' +
        'dwV1Xs5GUDxiq+AOpcJk/NhwV3Zu7IVGyku8AOpbHi9KitRzWs3GSBpes2AOpZHj9HisRzUozDSBmdo1APqaIk/IjvU1Wp1FWFogo4APqaIk/JjwU1Xq1GWFoho4APqZHk+IguSzUpzESCmf' +
        'lzAOpYFh8GZqOvPlwBJ8jbitANnWAd4DQiImGgp7+zdcfjALjT1Wz+KV1Z9dg54vPridAIeSnQo3IJdk6ZW58VOn9GANZNfTcfSIacOT94ZabnH8',
        '2Ab2BR2LM2NK2OI2RI2TI2VN2VOmaHndGrdLrdMoeIifEfgGegHdgJegIggFhgEegIegIfgGcgJegHhfEkfEjfHaeOafNcgNggHkgEjgEgfIdgNegMbgPagPdhMehLghIlhImgIfgLghHehL' +
        'fhJchPYhNZiPaiRcgOYcNieHkeEkdEidHedOZbRRVQHOTHAV',
        '/AG/EH/HI/JJ/LJ/NK/PL/QM/RO/SP/SP/TQ/TR/TR/US/UT/UT/VU/VU/VU/WV/WV/XV/XW/XX/XX/YY/YY/YZ/YZ/YZ/YZ/YZ7ZZyaZrbZncZldZkdZleaneapeaqebrecrecsecsedred' +
        'redredqfdpfdofdmfdlfdjfcifchfbggbfgbfgafgafgaegaegaegaegadgadgbdgbdgbdgbegbegbfgbggbggbhgchgbhgchgchgcggcfgcegcegddgcegcegcegcfgbfgafgZegYegYcgX' +
        'cgXcgXcgXdgXegXfgXggYhgZigaigcjfdjfekgflgflfglggjfggfgefgbfgafgZfgZfgZggaggaggaggbggcggdggeghfghgghhghigijgikgjkgjkgjkgkjgkjgkigkhgkggkfgkegkdgk' +
        'dgkdgkdgkegkegkdgkdgjcgjbgibgiagiagiagibgibgichidhidhidhiehjehjehjfhjfhjghjhhkihkkhkmhknhkogknglmgkjgkhgkggkfgkegkfgkggkghkghkghkfhlehlehlehlfhl' +
        'fhlfhlfhlehldhlbhlahlYhlYhlYhlYhlZhlZhmZhlZhmaimahmchmchldhlcglbglafkYejYejZeiceifeiiejiejjejjekkekkekkekkekkelkeljeljelielhelgelfeleekdekcdjadi' +
        'ZchXcgVbfTadRZcOYaKXYFVVATSARQAPNAMMAJL',
      ),
      register(542.4,
        'Arvgi/9v5/yAZXZaxstz/9AXVWXwprs/5AWTUWvnus+0AWSVXup0t8tAXSVYwq3r/rAXSUWtn1q/qAWRSRqjyp+sAVTRNohul/rAZVRMllwn2sAZUQMojqh4uBZTPModmd/pBWQOMobpc5jB' +
        'VPPLncqe3lBWQPMndse3mBWQOMmcqc6kBXSOMncob7jBXSOMmcpb7jBXROMnbqb9jBXSOMncpc+kBXROMmbrc+jBXTOMncpb/jBYSONmbpb/iBXSNNmbqb+jBYRONlbrb/kBXRNNmdsb/lBY' +
        'RNMmcsa/jBYROMmdub/mBYRNMmdsa/kBXSNMlcqa/jBYRNLmbvc/lBXRNLmZ4j/mBXRNLnZ2g/lBXQNLmaxg/lBXRNLmb3i/mBXQNKmb3i/nBXQOKlb2g/lBXQOKlbzg/nBXQOKkczg/nBXR' +
        'NKkbxg/mBXRNLkbwg/nBXROLlcyg/mBXROLlcwg/pBYRNLlbwg/nBXRNLkcvf+mBXRNLjcuf7mBXROLjdvg6nBXQPKkdwg3lBYQOKldvf3mBXQOLmdyh1mBXQOLjdxjznBXQOLkdxjznBXPP' +
        'MmdzjxjBWQOLkcwjumBWSNNjbwivlBWRNMkbzkypBXRNMlaxi2pBXRNMlaxhzoBXRMMkZugyoBWSMMkavhynBWRNNkaxj3nAWSRPpd1i7mAYZdY3z/y/vAQWaYxgtmxf',
        'AJzvzAThxapAK0y0DYi3xlAL322Ngo+t+AL443TitBvDAJ320Sgt/sBAI11xSgq7oCAG0zxQgo5pBAH0z0Ljp8r/AJ339OrwHrFAM67JT3EgqSAN89LZCJlleAM78IdBIkinAI206RvwFn7A' +
        'H0x3LqsDj6AI2y7OuxHnAAI309Ry1LrFAJ42/T14OwKAJ53AU26QyMAJ54BW38RyNAK65DX5/U1RAK65EY6AV0SAK76FZ8BY1UAK76Fa8CYyWAJ75EZ7BWvUAJ64DY5AUwSAI63BX3/SxQAI' +
        '64BY4BT6SAI64BY2CU4TAI63BW1/T6QAI53BV1+S/PAI53/Vy+S8OAI529Uu6Q7OAI528Vt2OAOAI417Ur0KGOAH417TszJIPAH418Rs0IRPAH308Qr0HaOAH309Pr0HiNAH31+Ps2IgNAI4' +
        '2ARv4KgOAI53CSw5MiQAI53CTx7OoSAI53CTx7PqSAI52CTx7PqSAI31ARu4MmNAH2zAPs2LlJAH2zAOq1JmHAH1z+Op2JmJAH1y+Pp1JlIAG1y9Oo1JlGAH1z+Oo1LpFAH0y9OmzJnAAGyw' +
        '4MivFj8AGzx7MjwHn9AH1zAPozMsBAI31CTr2PuIAI31CUs3PtMAI31DTt3PtLAI31DTs2OtJAI20BRqzLsFAI1z/RnwGsDAG0y6Qjq/oCADwuyRhj6vIA+voqYjcunX',
        'KAKKKHTPGfSJqVGuaErbGfYMQXIKgJKiGPhEeeNidOgfOegMafKcgLcgLagKeiMZgJdhLdhMghNhgOggOjgNifOfdNgePhePgePiePjfOlgNnhMmgMlhNhgPhgPhgPjgOjgOkgOjfOlfNphK' +
        'phJqiImgMogKuiFmhLddLjgNjhNhgPffNfdNjcNpbJuRHsAK',
        'DERFHRGKRIMSKOSMQSOSSQTTTUTWVTZWTcWUfXUiYUlYUnZUpZUsaUtaUubUubVubVucVtcVrcWpbXmbXjbYfbZbbaXbbUbbQbcJcdFddDfdDgcEhcFhcGhcHhdIhdJhdMhePheTgfXgfbfg' +
        'efghegiegiehiehheghfghffgffgffggffgfegfdgfcggbggbggaggbggbggcggcggdggdggcgfbggaggaggagfcgfdhfehfehfdhfbhfagfagfahfbhfchfdhfdhfehfehfehfegfehffgf' +
        'ggfhgfhgfhgfhgfhgfhgggggggghgfhgfigfjgfjgfjggiggifghfggfhffhffhfehfehgfhgfhhfhifhifhhfhhfigeigeigeiheiifiifiifiifiifiifijfijfikgilgilgimgingingi' +
        'nhimhimhimhimhimhimhimgilhikgijgiigihgihgihgihgihghhghhghhghhghighighighjghjghjghjghjghjghjgikgikgikgikgijfijfijfikfikgilgimgingiohiphiphiphiphi' +
        'phhqhhqhhrhhqhhphhohhnghmghmghmghnghoghqggshgthguhgthgrhgphgmggjgggfgeffdefeeffffhffjgfjggjggjggjggjggiggigghgghghgghffgffhffgffgffgfeggeghefief' +
        'jdekddmddnccpbbqabrZatXZuVYuTXvQWtNUrJT',
      ),
      register(722.0,
        'AQbuq/9uAOXrp85xAOWm0//xANZp3//uAPbo6/6vARbl9+15ARai7/1+ARYg6/37AQWf1/y5ARUew2o/ARUby2l/ASTa27l/ASTZ55k/ARTaz4k/ARTZ15k/ASTY55k/ARTY37k/APTaw4n/' +
        'APTY93n/APTX67o+ANSZt2m2AOSYy4m7APSX14m+AQRX01l/APRXw1k/APRW04l+AQRWy4l8APRYv1k6APRXx3m8APRYs2l8ARRVt+n/APRZo2n5APQXr7n/APRWz/n+APRXw7o9APRYt7n8' +
        'AOQYs4n5AOQXt3n5APQXv4n7APQXt7n9AOQYr5n7AOQYp4o+ANQZn2n8AOQYv8n5APQYs/o5ANQap5n5ANQZs+p6AOQZs6p6ANQan5q7ANQZs8q5AORYs+q6ANRar6q4ANRas8r2AMSar1s3' +
        'AMRaq6s1AMRap5szANRar9t1ANRZt8tyANRZr7tzANRas/u1ANSat/v4AOUdw/50AQgz57//AVeqy2/5',
        'AWabERjpAWaOELhsAUZOCJewASXO/Kb6ARXOFLdDAQXNUJgGARXOkGeDASYOs2VBATZR12SBAUbU74UAAUbW96X7AUbW76YyAUcW87ZyAVcYABcyAVcY/BcyAUcY6CcyAUdZ9FevAUdaBIkX' +
        'AUcZ9CjUAUcY+CiTAVecFLoVAWecGLnSAWecEIlLAXfeFImCAXggKMo/AXgfFLm/AXffBMm/AYggIPo+AYggIOo9AYghKQq+AYghGRo7AYijOUs7AZijORu/AYghIHqAAYfgFIoAAYggIMpC' +
        'AYghKPqCAYggJMpAAYfgHIn9AYggHLo8AYghLOp8AZhiNOr9AZhhMNqCAYfeEFkHAXedCEiGAYfeIJlGAYfeIKlGAYffILmIAYggJLnJAYffIKmKAYeeFJlJAYedGKkLAYecDIjOAXdbBEiP' +
        'AXecCEiPAYecEFjOAYecDDiNAXdbA+hKAXda/6gIAXda/9gHAXea+LgLAWfa7VgRAVfb/TgUAVieaadR',
        '4AK4AL4AL4BIvGFmOEjTEjWElZEmcEhfEfhEeiFgjEfjEdkFfkFkkEejFdiFliEhiEejFekFgkEdjFbjGfkFejFhjEahHlhEjgEdhFegFggEhgEfgFefFffFhfEjfEkeEcdGcdGhdEgdEgdE' +
        'jdEgdEfdFhcEhbEgZEiZEiZEgZEeYFeYFeYFfYEfWFcMHVAK',
        '/Af/Bf/Df/Ef/Ff/Gf/Hf/If/If9Jf8Kf6Lf4Mf2NezOexPevQesReqSeoTdnUdlVdkWdjWdjXdjYdjYdjZdjZdkadkaelbelbemcencendemdeleekfeifehgehgeghefhefheeheeheeie' +
        'eieeiefiefiegifhifhifgiffifdifdifcjfdjfdjfejfejffjfgjfijfjjfkjfkjfjjfhjfeifcifbifbifdhfgifjigkigligligkigjighigfigfigeigejgdjgdjgdjgejgfjggkggjg' +
        'gjgfjgejgejgdjgdjgcjgbjgbjgcjgdjgfjgfjgfjgejgeigeigfiggighighigfigdigbhgahgchgfhgjhglhgnhgngglggjgghhgfhgehgdhgdhgdhgeggeggeggfggfggggghgghgghgg' +
        'hgghggggggggfggfggfggeggeggeggeggeggffgffgfggggghggiggjggjggjggkggkfhlfhkfhjfhhfhefhcegaegaegaegcegdegfegheghehhehhehgehgeggehgeggeggeghegiehjeh' +
        'jehjehiehhehgehfegfegfegfegfeggegheghegheghdghdghdghcghcghcggcggbggcghcgicgjcgjcgjbgibghbghbghbggbggbgfbgfbgebgebgebgebgebgebgebgebgebgfbgfbgfag' +
        'fagfaffZffZffYfeXfeVfdUecSebPeZNeXJdVFd',
      ),
    ],
    [ // o
      register(266.0,
        'AUiapyortkoujjsjxr9njpDDRbr016yr38+/496/////GCMOglty0oo13slx4/7///HCNOhktwuluxxpjww63//+IBNTimsvukstvmnx48///+JBMUlnrxshxwudqx35///7IBLSklqxrgvu' +
        'raotzz////HCLRklpwqgtuscpu21//88HCLQllpwpguurbrv40//7/GCMPnkounlpwperw01//w/GCKNliltliptocrvws//1/GDKNjhlskjrtqbouup//6/GCJNhgltkhqvrcouvr//2/GC' +
        'KMjgktkiqxsgswvy//+/GCKOdekskdousbpvuo//6/ICKPfflslepwudsyyt//4/HCKNgflsjhqysgrwww/+6/HCLNhglrihrwpfputx/+y/GCLLjgkqhiqyoiqvu1/64/GCKNfekqhfptoe' +
        'outu//y/GCLMifjqggpwohottz//y/GCLLhgjohlqxlkqur7/97/GCLLjgjoggoxkinuq5//5/GCKMifiogeowohmsp1//7/HCKOfejohepuogovs2//1/GCLMfdhmejqxijstm//5//GCLM' +
        'ddhmfkrxijrtl/////GCKOediofhqxpjtvs+//3/GCLNgeioegpwnjrsp///5/GCLNedhndepumhqrp9//+/HCLOcdingdpungqsp7//5/GCLMfehmefoumhopl9//4/GCKMedhmefnumfoo' +
        'k5//3/GCKMedhmegnvkfnok7/98/GDLLfehnehmwngpqm8//4/GCMKgeindimymgpqm4/03/GDKLcdimdfmsldjomw/7w8HCKMbdjmffmrnbkpmt//v9HCLMbdimfdlrlajpmt/6v7HCLMac' +
        'jmgdmrmalpns//w+HCLMbcjmeemtlcjpny/7z/GCMJfdhmcinuhdqpk7/08/GDMJedhmcjmthdpqk8/15/GCLNZbilfdlrmblqox/7w9GCMLccimcglvkcmol2/3x/GCMKechmchkuidpok7' +
        '/11/GCMKddhmcgmreeoqj+/z4/HCNKcdilchnrchonl//x7+HCMKbcikbhnqbhoon/+w68HCMJbcildgnschppl//y5/HCMJbcgkdenrfenqi9/zz9HCNJbchldenqeempi8/wy9GCNKdcgl' +
        'dclsfeorl//xx+GCNKdchmebkuieoqn9/w1/GCNJbdhmgenregorm7/x19GCNJbchmhemrfgosn6/z7/GCNJbdhmhdmqefmqm6/y0/GCNJddhmfclsffnro9/wz/GCNJddinfcjvkeorq+/2' +
        'u/FCMLadjoiilumcotu4//u9FCOMeflqkqowofvz2///3/EEOKllrzx214uv8///////CGURrpqy53w1vv5///////AeYaopr1wu3vtl+052x/1/',
        'AYfyFUiFh25NpG6+OayAJZAZft6XtDf35YyBFSbuHWCSAcfr5ayGi65f0HLbu6Ra+KAehq+f4LpDHqAYXp0Oj1/xAdirCh6QuFQuHYfy9bqECXAaerAc1Nr5Jk/LTn4ZqXhpAXbo6VtFju7S' +
        'v9+Sg5C1PPAXbo6WtFju9Ux+BWj9F+RSAYcq+ZxKnyHZ4DLerEK+mXAaetDf3Rs5QjDJcsKNWox4AbfwAf5Rs6RjDLcvHLVq14Aafx8d2Mo0Kd8FVr9+GjkoAafy7b1KlvFZ4BRn54BeefAa' +
        'fz9c2MmvGa6CSo78BmkcAag07a0JlsDW1COj28AihRAafz6ZyHipBUx8Mgy19dbOAaf07azIjqEW07Ok108gZTAag09c2LlrGZ47Ql30vjUfAbh2Bf5QpwNhADavB9ytakAbh2/e4OouKd7B' +
        'Vp85+rZfAbh1Be4QnuJe9/Sn72uxTaAdj3Ij+Yu2RwNLe5QI32aKAdk4JlAaw5VxPQj9RO56mGAdk5Ej/Xv3SpKMh4MJd7mMAcj5Cg7SqwLiABYt82VnKSAdk7Ij9WrvNoFEYv82jcMSAfl+' +
        'KnBawzTxOOm9OM08M9Adj8Di8TrtNhDCYs/8W5GZAci6Af5PorJe8+Sn33W4DZAch6/e4OnqIc68Rm20RuDTAcg59d2LlnFY24NhxwOY+KAbg5+d2LloEY35NhxxQUEMAch5/e3MmqGa58Pj' +
        'z0SRL/Acg4/e3MmpGb67Pjz0SQLpAch4Bf4PprIg+ATo44WUQtAci4Bf3PqrIh/BSp62XWPmAbh39c1LonFZ57Mk2vOSIdAag15ZxFji/Sw1FZqkGJ8JAaf04YwEih8QuzDWokFH6HAaf14Y' +
        'wDii8QvzDWokFH5JAag26ayHkj/T12GbtmGO5IAci4Cf4RprJrDBQp6vmYq3Adk6Ei7UtvOxJHYyFwui0GAci49d2LooEY78KgyuPXEQAbh38c0KloDb46HfxvNOFXAci4Ce3PovHmA/Pm34' +
        'VVMkAel6Kj9Xu5PyLHfz/HlfcyAgp8OpDg1Cd/UVuGHq1z6aAgq8OqEg1CeAUXuFIozy5ZAgp8NpCe0Ab8TVrDJl1xzVAfo8MoAby/W4RSoALh1tuPAfo9MoBcyAX4STqBOk4uyTAfn9MnAb' +
        'y/V3RSp/Ph3twRAfn9Lm/ay/U2QRn8Of3tvMAgo9NoBczCX5TUrBRo5xySAgo9NoBdzDX5TVrCSq5yxRAfo8MnAcyCV3RSpAQn1utNAfn7Kl+Zw/S0OPm6NhyppEAel7Fi7Vv+OsKLf0IVvm' +
        'm9Acj5/e1Mr5Hd8ARm86YeYgAbh08avFky/Wy2Iez2UJRgAbiy/bwKm1Eu71GctySIOvAclxDk0XvAU1DMACirRTX6AcjwC7wgCCWPZ1+AXeVbUA',
        '1AoGAoGNdGTMGXOKcKQdETdHZcHndIfdEZeGZeHegEQfHQgFWhIdhHihFWgIgiGqiHojJeiFZiHskJrjMYiJdiFYhIViIbiFbhGchGggEhfEUdKPeESeGQdEXeJmfIjfLRdFZfHhfFtgH1jJ' +
        '1iH1hJwgEugFqfIqeJygEwgFtgGogKfdLYbLfZQtVP1JOnAQ',
        '7AclDcPGcBJcAMcAOcAQcAScAUcAVcAWcAXcAYcAYdAZdAadAbdAbdDceHceJdeLdeNeeOeePeeQeeReeSeeTeeUeeVeeXeeZeeeeeieeleemfemeekefheffefdefbffafgZfgYfgXfgXfg' +
        'YfgZfgbggcgfdgfcggYggUgfQffNgfMgfOgfQgfSgfUhfWhfWgfWgfXhfZhfchffhgihgjhghhgehgbhgXhgVhfWhfYhfbhffhgkhgnigpigqigpigoigoignigligkighigdigaigYifXif' +
        'YifbifgifligrjgwjgyjgvjgqifihfbhfYhfXhfYhfaifcifcifdifcifahfYifVifUifTifUifWifYifaigbigbigchgbhgahgahgahgahgchgdhgehgfhgghggggggghgggfgffgcfgYeg' +
        'UegQehOegNfgOfhPfhQfhRfhRfhRfhRfhQegPegQfgRfgTfhWfhafheghighlghngiogimgijfidfhXehSegRegSfgVfgXfgZfhbfhdfhfghhfhjghmghpgisgiwhi0hi3ii6ii7ij8ij9ij' +
        '9ij9hj8ij7hj4hj1hjygiwgjvgjvgivgjvgjugitgirgiqgiqfipfipfipfipgiqgitgiwhiyhiyhiyhixhiwgivgiuhiugitgisgirgipgingilfijfhhfheehcehaegYdgXdgXcfZcfccf' +
        'fbfibelaepZdsYdwXdzVc1Tc1RbzPaxMZsJXnFV',
      ),
      register(540.8,
        'Afw2z0y///6CEbppyk1//9DDanmvj1//8DDaqoxj5//+CEauv0r9///CFawv2w////BFcvn0r////CFbrjwn99//CEangtj44//CEZjbpdxx/+CEZiZoZv074CFZhYoYvw44CFZgYnYvs44C' +
        'FZgXlYto34CFZgWnYtl32CFYfVmYuq12CFYfUlXtp1zCGYeSlYulzzBGZeUkawkyzBGYeRkavjx4BGYeUlaxmy4CFZeTjZvky4CGZeSkZvhz9CGYeTjZwmx3CGZeSjZwly6BGYeRiXukx3CG' +
        'YeQjXujw4BGYeQjXvlw2BGYeSkZxpu1BGZeSkbzpu4CGaeSkb1qu1BGYdOkbyltzBGXeRlaxowwBGYeRlbynxxCGZdPhaxkwzBGYdQhaym1xBGYdQgZyl2xBHZdPhazk0xBHYcNgazhxxBHY' +
        'cNgayhywBHXcMhbxhywBIWcLhbyhzzBIWcLjczk02BIWdMjc0ly0BIWdLjb0ly2BJVdNkXvmysBJUeOkSrszmBJVdMmYyswuBJVeLmb0qxtBJVdLjZyr0vBJVdMkZyrytBJWdMiayrytBJWd' +
        'LiazqxtBJVcNiZyryrBJVdPjVvt0lBKUdOkTruxiBKVdMkTtvxlBLVdLmUurylBLUfMtXxpynBLUfMpWxpznBKVfNnWwtzmBKWhTqZzr1pALbtf3r/3/7AQajgzmmyyg',
        'A8Bgx4x7ogyA8Bhy4x7nl4A9Bhy2x8qm5A+Cky0z/qo3A/Coz03Gut5AAEu449O79/ABGw56AR5+FABHw7+BQ5BJABIv8BCQ3HQABJt8DFQ1PWACMu+FIT4WZADNv/HLW9XbACNv+JLY9WcA' +
        'BNu9JKW5VaABNt8IIV2TWACNt7IJW4TWACOt8HJW7SWADQu+JKZ9UZADRwBNOeCXdADRwCNPgCXeAERxDPQhDahADQxDPQgCYhACQwCNOe/WfACPwCNNdAXdACPvBMNc+WcACPvBLMb9WbAC' +
        'OuAKKZ8VZADPu/KKZ8VYAEQwBMMc/YbAERxCOPgDbfADRwBMOhEbfADRv+JMeDZcADRwAHNdFbbADQxBHNdFcbACPv/FMcCZaABOvAFMbBYYABOu/EMaAXWABNu/DMbAXXAANt+BKb/XWAAN' +
        's9AJa9WUABNr7/HY7UTABNr59GW6RRACOs49GV7RRACOs4+GU6SSADOr39FR5QQADOs49HP5RRAEOs59JP7TSADOr29GN4RRACNoy5BK1OOACNoz4BJ0NMACNp16CJ0PNABMp15AJzOMABMo' +
        '14/IyOLABMp36BJzPLACNq58FJ1SNADNq47IJ0QNACMoz5FGvKKABMmu1BCsGGABLlq0/BqEEABLlpz+CqEEABLls0+BrEEABKlu09BpECA/Ikuy7CpFDA8HcvtyCsbF',
        'jAOgIMaKISKGMIFLOEPTEWaFdeJgiKYhFYhFckHjlLlmLdiIhkLjkMllKhkLciHjlLmmKjkMkkLkkLkkLijMdgIegIggKljLYdFbeHkgMgfKfeJifMlhMjgNlgMjgOedKdeKgeMZbHUZEfcL' +
        'meMhbNfbLjcNmcMhaMXXFbZJiaNncMqdJpcJoaJnYKnKKcAO',
        'jEdiGeiJehLegNffOfePfcQfaRfYRfWRfURfSRfQRfPRfNReMSeLSeKTdKTdLUdLVdMWdOXdPYdRZdSadUbdWcdYddadebeedeeggfihfhhfghfdhfchfahfYhfXhfXhfXhfYhfZhfaifbif' +
        'cifdjffjfhjfjkflkfmkfmkfkkfijfgjgeifdifeiffifgifhjgijgijgjjgjjgjjfjjfkjfljfmjfljfkjfhjffifdifcifcifeifgjfijfjjflkgmkgmkgmkgmkglkgkjgjjfjjfjjfjjf' +
        'kjgkjgkjgkjgkjgkjgljhljhkjgkjhjihjihiihhhgfhgeggdgfcgfcgfdgfegfegffgffgfggfihfkhglhhlhhjhhfghbfgYegWefWefYegbegefggfgighjghjghifhhfggfggfgffgffg' +
        'ffgefgffggfgighkghlhilhilhikhikhijgijgijgikgjkgjlgjlgklgkkgljglhflgfkefkeekdejdejdejdejefjffjgfjgfjfejdejbdjZciXciWciVbiUbiVbiXcibcifdjiejkejmek' +
        'mekmeklekjdkhdkedjdcjdcifdihdiidjjdjjdjkdjldjmdjmdkmdkldkjdjhcifchdbhabgXagVahVaiXbibbjdcjecjgcjhcjjdjkdkmdkndkodkodjpejpejqejqdjqdjpdipdipdioch' +
        'ochocgobfnafnZenXenWdnUcnSbmPbkMagIZbDY',
      ),
      register(722.0,
        'ANt+sy06AMw9ry3/AMxqsy2/AKhtt66yAKeqt98uALeqs99wAKeuu79wBJesy33yBJgtv204BJfht00/BIfdt21/BIfcs++/BHedq/4/BGdcp6u/BGcbp4r/BGcan1o/BGcbn0m/BGcbn0m/' +
        'BHcan0n/BHcanzn/BHccnzo/BGabmzo/BGabmzq/BFZal0o/CFZcl0o/CFabjym/CFabixm/CEZbiyn/CFYYixo/CFZZiyn/CFYYiyn/CFYYhyn/CFYYizn/CFXYiym/CFYZhzn/CFYZh0n/' +
        'CFYYi0n/CFYYh0n/CFZYk6p/CFZZj4n/BFZXl6o/BGYXk8o/BGZZk3n8BGZak4p/BGYZl7q+BGYXk6r/BGYXj6r/CFYaj2o+CFYZi4o/CFZah0n8CFZah0n9CFYYgzm9CFXYfyn7CFYZfzq9' +
        'CFYYgzr/CFYXh0t/CFYXi5w/CFYXj3x/CFZXj5y/CFZXj5z/CFZXl42/BGaYpz4/BGamuw77AZhpt5+/',
        'AEfcOKo5AFXURKp1AE2YQKmLAB3qQLiNAB5wSOjOAA5xRQlPAA5uTTpRAA5gYTqSA/3UXLoOA+1QYCk9AA5RgKj3ADATwXa6AGFV3tWOAHIW61VZAJJW73WqAJKW95WxAJKX+7XyAJJY/8Y0' +
        'AIIY/8a0AIIY/+b1AIIYA/d1AJJYA+d1AJKYA/e1AKMZCBg2ALOaFEi5AMQcHFk+ANRcIGmCAOTdJHoFAOScIFnDAOScHEmCAOScGEm+AOScGDl6AORbFBk2AOSbFCk2AOScHDl3APTcHEl9' +
        'APTcHEl+APTcGDk4AOSbFCjvAORbGCjzAOQbE7iwANQaD8f2ANPaEAh6ANPaDBh5ANPZC8g5ANPYB2e3ANPZC5g3ANQaFAj6ANQcGBj7AORdIDk9AOTeJDj+APUeJBj9APUeI/h7APUeJ/h8' +
        'APTdH9j7AOScE4i3ANQbAzh0AMPa+wgyALOZ+vfwAKMZ8tdvAJKY5kawAIGW0YT0AGBUwQH7AF+Q3M//',
        'kAGmAErAEyAG3AH3AHxAFoCFdHHJGIQNMdWHlZEkbEjcEjdEieEifEffGegGfhFfhGdgHfhGihEjiEmiEmiEjhEjiEhhFggFfgGhgFigEjgEigEghFffGihEdfHcfHegGffGdeHbdIcdIhfF' +
        'hgFjhElhEjiEjiEmiEkhEffGdeHceIceIbcIYaKUWMPMNLAL',
        'kAZkCZlDalFamGanGaoHapHarHatHbuHbwHbyHbzHb1Hb2Hb3Gb4Gb4Gb4Gb3Gb2Hb1HczIcxJcvJctKcqLcoMclNcjNcgObdObXPbRQbMPbJPbIQbKRcNScQUcUVcXXdaYddZdfadhaejbe' +
        'lbelbelcflcfkdfjdfjdfjdfjefjefjefjefjefiefiefiffiffiffiffiffiffiffhffggffgfegeegeegeegeegeegefheghegheghfghffhfegfdgfdgfdgfegfehgfhgfggggghhgihg' +
        'ihgihgjhgjhhjhhkihlhhlhhmhhmhhnhinhimhilhikhijhhjhhjhhjhhjhhjhhihhihhhhhhhhhhhhghhghgghgghgghfghfghfghgghgghhghhghighighighjghjghjghjghjghjghigh' +
        'ighighhhhhghgghgghfghfghfghgghhghighihhhghgghfggdggcfgcfgcfgcfgdggeggeggeggeggefgffgffgffgffgefgdfgdfgcegbegbegbegbegbegcegdfgffggfghfghghhghhgh' +
        'hghhghighihhjhhkhhkhhkhhlhhlhhkhhkhhjhhjhhihhjhhjhhkihlihlhhmhhmhilhilhikhijghighgghfghefhefhefhdfhdfhdfgdfgcfhcfhcfgcegcegcegcegbegbdgadgadgZcg' +
        'YcgXbgWbgVagUZgTXfSWfQUfPSfOQfNNfMKeLGe',
      ),
    ],
    [ // u
      register(266.8,
        'Agqw3v3xry112tx3x03x75ARTn2y52s////z7///////AQPlvz2xp6/74kl5//////APOluz1zp4/74mk5//////AONksw2041/+6unx//////ALPjtu0x1t//5ynp//////AKSdqq0yut7+' +
        '7yjn+/////ALSenqywut957vip//////ALRmntyvuy/30qmx//////ASXmuvvwk4/60kp9//////ARVlssuti2/40ln8//////AQTlnrvvpw/61mm0//////AQSnosvtmy/70kl1//////AR' +
        'Vmsuwwk7/+2kn///////AQUmqttuk5/62ij///////AQWlqtstk//60np1//////APWlqtssk//6ymq1//////APXkptrri//5xop3//////AOVkptsrh9/4yoq1//////AOWjotsqf//4uq' +
        't4//////AOVjosrpf8/4wor2//////AOVhptrpf//4xoq2//////AOUjoturg0/4zjj1//////AOUgpstrfy+5zii1//////AOUhortrf0/5yjk3+/////ANUhprsrg1/5xjk2//////ANUg' +
        'oqsrf2/6wjk1//////ANUgorsrg1/5xij1//////ANUfpqrrg1+3wji1//////ANVeopprg4/5wlk2//////ANVfqqqsh4/5xml3//////ANVfqqqsh595ynm3//////ANUfpqrsg3/5ylk2' +
        '//////AMUfopqrg2/4yki2//////AMUfpqqrh3/5xki1//////AMVgrrrsi1+5wll2/////8AMVgstrqk475zlm1/////8AMVdoqpsk3+31ify//////AKUeopprmy+30fir9/////BKTemp' +
        'qsmy/3zehq8/////BKTenqqrly/1yegr+/////ALUeprqriy/1yfeu+////7ALVeprpqjz90zfev9////9ALUcosqrkz/0yght9/////AKUeoqprjw+0yfgt+////9ALVcprqtjz61ygfv+/' +
        '///7ALWcprqsi261xifw/////+ALWaosprh461wjgy/////7ALWbospri490xigx/////+ALWaosprh4+0vhfw/////8BKVZlpnqj1+zxght/////9ALWapqori551wihw/////+ALXZpqos' +
        'i721wjlx+////4ALXaoqoqj612wlpz/////6AKVZopori060wffv/////9ALXbqqorj912vjlz/////+ALYbqqoql820ujo0//////ALYaopnpm810tkp0//////ALYanpnpl610umoy////' +
        '//ALXZooosi712vjku//////ALXapqruj1440lws//////AKYXpxy2t4///x////////ANeWty1/9w8/4x/8//////ATfiYftyotv6uz23v86/7/',
        'ANrClAiGacW6m5zPirghluAMsClDoHflbBs8FOllcnTCAKtCjGtIqrcGr9FKn3O8Z6AIsBiGsGqoVFn9DEb1w4R0AGs9fDk/njKAd7A5Puz462AFt1eAb5XfD4Ox21CezG0NAHt1gCe/ciI6' +
        'Ry77GoyTrMAJw5jHoImtbHgDNNYEZpYeAIw+hFqHioYCewDHf5LsMoAKxCiDqIhiZChq5Dj3FyKsAMzDiErKlhZFnw7IrAGGV/AJw9Z5f+faFzIotqCXnNgJAIu6X0a3UUDpEaikAShbaAAK' +
        'u9a4f8VXOrPbjvMdresVALu+d6i/WbRwVdnCQjwi0ZANvBi9lCYgV1agqEVp4n7kAOvDl/nFalX6ejtGas9tBoAPwFnBqHdpb+hnyJgzFyKuAPxHoCrIendBjo0Lj2K5OvAQxJpCsJgogFnr' +
        '4Om6LCTzAQxJpCrIgniElq3Nm5LBNxAPwHmAoFcie9ekvGexD3DpANuEh8kAadT0Weq/Wo8u3SAMuCf7h9YaQvRZn7Ri2nxOANtCg7g8WaOvRYm7RjzsxOAMtCg6f7TZLtPUg4NgwtxIAMsB' +
        'f6e6RYJqNSc0KevrwHALrAe4c2PWGmKPYvGZsnpBALr/d4b1OWFjGNUrDXpkl/ALsAe6c3OZJmIPWtHaumqHAMtBg9e5QeMpMVayMh22yPANtCi+e6RhNrPXd1Pk6c3UANtCh+e6RgNrPYe1' +
        'Ql7/2RALsAd6b2OaJlLSZtIew0rAAKr+d4ZzLZFgGNTnCXqzk7AKr9e5Z0KeGgHOSnCWqpj7AKr6b4Y0KgHgHOTmBWsbd7AIq2UzUvIXDa/IQYzOkUQ0AGozPsOoFMpSxBKMi4FR9eAFowNq' +
        'LmEKnPu/HJe0CJ5YAFowOrMnFMqQw/JKg4EM7bAGoyRuOqIQ5T3CNQpBPLBjAGoyRuPrIR7V4DOSrCQHCjAGoyQtOqHP3UzBNPn9MD9dAGozQtOqGO3Ty/LNl7M/8cAHp0TxStHR9W5DNTsE' +
        'Q/BkAHp1V0WwITCa9GPYyKXCIpAIq1W0WxIREc/GQa0MaDLrAHp1UyUuGMCZ6CNWvFTBElAHp0SxTsEK/X4AMTsDR8BiAGpzQvRrBK7U09IOn8Ow8fAHp0SxStBOAW3/HRr/R19jAIr3Y2Xz' +
        'DXGeAINb2LaEQtAJs4b5a2HcJjENUh6QeIYxAJr4Z4Y0IZHgCMVf3PcEUwAJs4a4Y2GZHjFMTg6OcGYsAKt4c6b5GhMpLRWm/TeMjsALu5e8d7HkPtPVbrDWhQn4ALu5e8d7IiQuOVfrDWiS' +
        'm+AKt4c6a3HaNoJQgo9TdOi6AIp1Z1SuEMFc+EbiwHaDScAFmxUsIkBCEUx8SgiDduRYABm4RfEa/Crce5GiMmKDYcA/g8XO7Mj3qoN1uq5lDqhb',
        'xAkoNRjUJaXIMXJIRJIKHIMKPQKneFmfFTeEUbFhgEggEnhEogEtgEsfEweEtdEoeFgeEggEhgEhgEhgEfgEggElhElgEmhEjgEegEghElgEkgEcgESeERcEVdFcfEcgEWfFZeEegEihEghE' +
        'ehEbiEYgFfiEkiEljEdiEmjEqkErjEpjFkhEegGXZKPAOPAa',
        'wGetKerNfpPfoRfmTfmVfkWgjYghZgfZgcZgZZgWZgTZgPZgLZgHYgCYgAXgAWgAVgAVgAUgATgATgATgATgATgAUgEVgKWgPXgZaffcfjeemfepfeqgepgelgfhgfbffWffSffQeePeeRde' +
        'UefYefcfffffggeggffgefgfggfhgfkhfmhenhfnhenheogeogepgergfsgftgftgfsffrffrffsfftfgufgvfgvfgveguegtegsegregpefoffmffjffhfggfgefgefgfggggghgghgghgg' +
        'hgggggggggggggghgghgghgghgggggfggfggfggfggfggfggggghggiggjggkhglhglhglhflggkhflgflhflgfmgflhfkggjgghgggggfgheghegheghfghgghhggiggjggkgglgglgflgf' +
        'kgfigggggeggcghZghWfhUfhSfhRehReiReiRdiRdiRdiTeiUeiXeiZejbficficficgicgibgiagiZgiYghWfhVfhVfhWfiYfiaficgidgidgiegifgighihhhihhihhihhghhehhdhhdhh' +
        'ehhehhehhdhhbhhZhiXhiXgiYgiZgibhhdhhfhhghhhigjihkigligligmiglihjihhhhehidhiehigiijihmignigoigpigqigqigrigrigrigrigqigpigpigoignhglhgkhgjhghggggg' +
        'efgcegadgZcgXafVYgTWgRTfPQfNNfMJfOEfQAg',
      ),
      register(544.0,
        'Aguvl3l3/70ARgrq4z5///AUatlzr2///AVarl2r////APXsdzi8///AMYtg0i////AMZpg1l////ANbnf7y////ANani2t////AMZjew36///AOZga0k3+//AOXeWpe37/yAPYcXpc03/uA' +
        'PWcXnc32/rAQWbXma2y/rAQWbYmb3y/sARVbXla3w/rARVaYlbzw/tARVaYla1v9rARUaYlZxw/rARUZYkZyt+oARTZYkYyt8mARUZXkZ0q5lASTZXjZzr8nARTZXkZ1q7nARTaWkZxr6qAQ' +
        'TaWlYxt6sAQTaWkYwq4sAQTaWlYxr3rAQTbXka1q6uARSaXjY2p3sARSaXjY3n4qARSaXjZ5o3rARRaXjZ2o6qARRaXjZ0n2rAQRaXjY1n3qARRaXjZ1m0qARQaXiZ1m0pARQaWkXwnzpARQ' +
        'aUkWwoxqARRaUlYvqwrARRaUlYyrxsARRaUlXyqxqASRaWkZyq2rASRaXjb3p3pASRaXjb0q3rATRaYib2q/qASQaYib2q/qASRZYjc1q7rASQaYjc3p9rASQZYib4o8qASQZYic4p8qARQa' +
        'Xic5p/qARQaVhb3l1mAPQbVjb2nzoAQRbVid7l4nAQRbVjd9k4oARRbVid/k4oARRbVjd6k3nAQSbVld/j3nAQScWle+k/lAQTfapj8o2rASZsi9+/8/yCFUmiyporxr',
        'AEPCaXqiyOZAEOBYZskxOlAFN+UZtky62AJN5HMiepd1AJJ2BIVOjayAHG03FJLdVqAGH0xDEJcYmAHJztBBohupAILzsFCl/DdAKNyuJWlBHEALQ00TZo/J+ALS24YYnAC/AMV58ferNDFA' +
        'MW48gerMABAMX58ifrO/DANX58igsNHEANX48ifrMSEAMY47ifrLPEAMX36gerIODAMY47hgsNaIAMY47igsNYHAMY36hfrLVEALX25feqIS/ALX15edpIR9ALX14ecoKS9AKV13dbmKT8AK' +
        'W14dbnLU9AKV04cbmKS6AKW04cbmMU7ALW15dcnMW8ALW04calJR6ALW04cakKQ6AKV03bYjIQ5AKV03bZjLR8AKW03cZjNS+ALW04cZkPV+ALW04canPX7AKVz1ZXmLV0AJVz1ZYnRY5AIV' +
        '01YYoUZ4AJV13ZapXd5AIW23acqZf6AIV12ZapWd4AIV11ZZpSd3AIV11ZYnQd2AIV12aYnQg4AJV12aYlNh3AJV12aYlMh6AJV12bZoOh7AKV12aYoMf5AKV13bYoNf4AKV13bYpOi3AKU0' +
        '2aWnMczAJTz1WTiMYvAJU03XUjSbyAKV14aWmReyALV15bXmQdyALW16cZoSg0AMX37ebsYl6AMZ49hfvfrCANY59ifqcGCANV34dZkRO3AMP0xZVbNKuAFNzrZkRD4W',
        'JANJCIJRGJTIJRGNQETREXTGeXJrgEkfFhfHefJhgHgfIjgHigHjfHjgGeeJggIefJjgHigHhgIdfKdfKegJcgKhiIjjHijHjjHghJfiJfiJhjIhiIagJYfIXfIZfIZfJdfKggJgfIkiGihH' +
        'hhIkiHiiIiiHliGghJbfJjjHkjHjjHhiIihHmhGrgFuTHmAM',
        'AAZADZAHZAKZANaAPaARaATaAUaAVaAWaAWaAWaAWbAWbAWbCWbFWcIWcKWcMWcOVdQWdRWdSWdTWdUXdWXcXYcYYcaZccZceackcdoddqfdrfdqgdogdmfdkfdjfdifdifehfegfeffeege' +
        'egeegefgeggehgfigfhgfggfggffgeggehgfjgfkgfkgfjgfigehgeggehgfjgfkgflgfkgfjgfhgffffeffeffffffgfggfggfggffgfeffefgffgggghgfjggjggjggjggigghgghgghgf' +
        'hgggggfggeggdfgcfgcfgcfgdggeggfggfggeggeghdghcghcghdgheggfhghhgihgjigjigjigiigiigiigiigjigjigjigjigiighhgghgghgghhghhfhhfhhehhehhehhfhhfihgihhig' +
        'hihiihiihiihhihghhehhchhagiZgiYgiYgiYgiYgjYgiYgiXgiXgiXgiYghYghZghZgiZfiZfhafhafhbfhdgheghfggggggggfggfggfggggghggjggkhgkhgkhgjhgjhgigghgghgghgg' +
        'hggiggjhgjhgkhgkhgjhgihgihghhghhgihgihgjhgkhgkigkigkigjhhihhghhdghcghbghbghdghfhhhhhjhgjigjigjigjigjigjigjigjigiigiigihghhghhghhgihgihgjhgkhflhf' +
        'mgfogfpgeqfereerdesbdtadtYdtVdsScoOclJb',
      ),
      register(722.8,
        'Aim+08//ARgo01/+APkp4w/9ALgr22/5AKct75/7BKbo/+//BJbr6+//BJcx////BJcy36//BIcku2//BIdis6//BIdgr78/BHcgp426BHcgp325BHcfozy5BHcfpzx6BHcgozw6BHbgnz95' +
        'BHbgoy02BHbfox55BHagnxx8BGaflyw9BGbfl2y6BGbfk1w2BGbfk4w2BGafk1wvBGafj3xyBFafj4zxBGZdiyvxBFZdi0xwCFZei0vxCFahg2xuCFagg1vuCFZgh0uxCFZehztxCFZfizsx' +
        'CFZfk1tzBGaik7y7BGajl/36BGbjk/27BGajl/6/BGail///BFajk/5/BGajj/16BGaij/38BGYgk/2/BFYgk/5+BFZgj/1/BGZgj+0/BGZhi8y6BFZfi8y4CFZfi7z6BFZfi7x5BGZfh8w2' +
        'BGYei+x4BFYdh8v9BGYeh+w/CFYdi8x/BFZei+w/BGafj/v/BGagk8x/BGZhn754BGavxt/6MAVWrf7k',
        'A+nnPLssA9qkVStyA+sZYTwzA+zYCNnvA+0iBEjsA90m67kvA+1nyso2A/3msYv5AA5Zvfz6AB8Wylx+AC+X1rd7ADAY4xb5AECY60b3AFDZ84bvAFEa+7arAGEbA+brAGFdCCcwAHGdEEZx' +
        'AIIdEEawAJJdGEWxAKKeIG53AKMfJG4/AKLfIG7AALLgIH+BALMhKI8EAMOgLJ5GAMPgLJ6GANPgKH7EAMPfJF8DAMOfIF7CAMOgKH7GANPiMK8JAOPjNL9KANPhLJ9LANPgJH8JANOgJH8K' +
        'AMNfIH/MAMLfHI/QALKfGIATALKeGI/SALJcEF/TAKIaBB8PALJbDE5PALKdFG7TAMKcFE8VALKaDA8MALKaC98HALKbD/8IAMLcED8KAMNdFG8JAMNdFD9EAMNdGD9CANOeHF9FANPeIF8F' +
        'ANPeIC8DANPeH/9BANPeHA9+AMOdG9+7ALNdF8/6ALMeF7A9AKKeF4CBAJIdDtGEAJEcApJNAHCx+kHg',
        'LAKLAJJAHJAGJAFJAEJEFJHIMLLYQIbVGZZIWbJXcJacHZdHafHegFciGeiFjjEikEhkEhkEkkEkkElkEkjEhkEhkEjlEnkEnkElkEjkEjkEhkEjiEihEkfEheEfeFjeEmdEkdEgeEefFgeE' +
        'ieEjdEheEgfFigEigEhgEhhEghEghFghFhgEfgFbdIVRLLAN',
        'LAYLAYLBYLDYKFYKGZJHZIHZHIZHIZGIZFJaEJaDJaCJaBJaBKbBKbAKbALbALbAMbBMbBNbCNbCObDObFPbGQcIQcJRcLRcMScQTcTUcWVdXWdYXdZXdaYdbZdcZdbadabdZbdYceXceWce' +
        'WdeWdeWdeWdeXdeYdeYeeZeeaeeaeeaeeaeeZfeZfeZfeZfeafeagecgedgeegeehedhechebhebiebiecieeiegiehifiifjifjjfjjfijfijfijfhjfhjghjfgjggjggjghjghjgijgjjg' +
        'jjgkjgjjgjjgkjgkjgkjgkjgkjgkjgkjgkjgkjgjjgjjgijghjghjghjghjghjghjghkhikhjkhkkhlkhmjhnjhnjhojhojhnjhnjhmjhljhkjhjjhjjhijhijhjjhjjhjjhijhijhhjghjg' +
        'hjghjgiigjigjigjhgihgihgihgjhgjggkggkfgkfgjfgifghfggfgffgefgefgffggfgifgjegkegleglegmegmegmeglegkegjegieghfggfggfgffgefgefgefgffgffggfghfghfgifg' +
        'ifgifgjfgjfgjfgjfgifghfggfggfgffgffhgghgghggghgghggiggiggiggiggigghgghgggggghgghghhgghgghgghgghgghgghgghgghgfhgfhgghgghgghgghgghgghggggggggggggg' +
        'ffgefgdfgcegbdgacfYafXYfVWfTTfQQfONeLIe',
      ),
    ],
  ]},
  // f5
  {lead:false, vowels:[
    [ // a
      register(258.0,
        'DGLJUignqqohYcXcfm4/1/EFLHUkglppkbYaWXagv4/+EGLGUmgkopjaYZVVZdrw78EGLGTlgkmojaWXVTXbqtx5FGLGTkgkmojYVXTTXeprx8DHJITkfknpkaXaXWZeruy6EGLGTiekoohV' +
        'WYVTYjrt18EGMHSjeknphWVYXVaiquw9',
        'AhsGNq+X0OsFNi3BPZyHRa',
      ),
      register(529.6,
        'IBXrtYljuv/JBWwuYshs0/JBW1sVkerx/JBW2qXehqz9JBVxqXfjs0+IBUvqWeluu/IBTqpYektv8IBSpnafmvy5',
        'ATkyThz5NCJ',
      ),
      register(706.4,
        'CEfecru2ECebfqrpDDfciprpDDfcmlpsDDfdnkosDDfcpkpwDDebqkqsEChcijov',
        'ADrJDB0H',
      ),
    ],
    [ // e
      register(258.4,
        'CGRadXTRbdemstnpv38444CGQXaTQQXXailhfmtw7tttCFPVZTQPWXbhjehnsw7vvvDFPVYSPPWYbghbgosw3vvvDFPVYSPNVYbgfZfnsu6vvvDFPTYSONVWafeYcjptzvvvDFPTYSPOWYaf' +
        'eYckptxxxxDGPSXSONWXYeeZahosuzzz',
        'AgkFg24NkuDd2LPo9Sn9E/',
      ),
      register(533.8,
        'EFGOkcXirxxFGFMhcUfrxxFGFLfcTgw22FGFLcdVh7//FHELadVh388FHEKZdXi166FHEKZdXk388GIEKZdYk588',
        'ATpuJUukjYR',
      ),
      register(702.4,
        'BMQTXp/1BMPQYl8yBMOQbk81BMQSYm5wBMPRZo0tAMQTbo0uBMPSao3uAMQUcr3v',
        'AKh4wjxG',
      ),
    ],
    [ // i
      register(267.6,
        'ATvsurmjUcaijfbp173/9wASvqtqkfPdZifcXlw65//sARtptqjfPdZhfdXmx5//9qAQrpsqiePdYffeVju3/952ARrpsqgePgYgedWku3//2uARuprpgePhZhfdYmy4/+7pARuprpgePgYg' +
        'ecXmx3//5rAQsnpofcRfZhgfZo09//66',
        'AGkU3YuIbpCW0NRi8VW4+b',
      ),
      register(528.4,
        'AfXTNqgat/6AiZSOqeXq88AiaSPjdVp4+AjaTQjeVq5/AkaURlgZt87AjaVRniau75AjbVRliZr56AgZUQkgXq65',
        'AfS4FnFenp2',
      ),
      register(696.4,
        'BTNMbetvBTLJZapuBUKJearsBVKKgcuxBWKKgdu/BVKLfcv/BVLNcdx5BWMNdg1z',
        'ALBI18+W',
      ),
    ],
    [ // o
      register(265.2,
        'FCQXiosztxkhjchgx/////GBOVkrrxsxkaeXfds4+///FCNQkpnuqznacXhft6+///FCNRmqnurvhbcVfft48///FCNRoqnuuzmcfYgiw6////FCNTnqmuswgbcWhiv5+//7FCNSmplutwgb' +
        'eXiht5////EDOQnplvuxhcfZhjv5////',
        'AbkrPo9a0Yy4KWlt+Vs1M0',
      ),
      register(531.4,
        'AUpwwZWb4//IBZuvbhks9/JBXyycfkq//JBX3uZejp//IBW2uYgkp//JBY7sYclp/9IBX2sZcjo/+JBX6tZbin/+',
        'ARkbZj/BOkX',
      ),
      register(694.0,
        'CEbgis/tCEcdlo8lCEcdro/pCEdepu/pBGdeqx8mBHcfm6zmBHbgh60lBGchf28k',
        'ADgAda09',
      ),
    ],
    [ // u
      register(266.0,
        'APnTjpw1u15860z///////ANmSgnswl113zrw9/////9AMlSfnqth0yzvmv7+////2ALlUenoti1yzumx9+////1AKjWdnlsh2zytku6+////1BJkWcoksi301vjx8/////6BJjVdqksl3z1' +
        'wpw7/////4AKkVdpktl2z1vqw8/////5',
        'AGqKU1JmARuOm8/a3ThHJE',
      ),
      register(530.8,
        'ATXqlyvn/9/ATWjfunm88/ATWmgtop/+/AUWohunp96/AUXpitnq78/AUXqkupt7+/AUYrnyqw98/ATZqmzoz9//',
        'Af2b7H38V/f',
      ),
      register(696.8,
        'DDbnjx//CEbni+/2CFcmi4/5BGcmiz/8BHdljx/8BHflku/+BIilmu4/BHfjm502',
        'AF8abqzz',
      ),
    ],
  ]},
  // f6
  {lead:false, vowels:[
    [ // a
      register(267.2,
        'GOLDIgnmszvkfrmflu1zzwIOKDIdnmquphikfhtx3vvwJOJDHemnuopnlhdk0p4ytwJNIDIbjtvmnvmhlmvx/ys0IOIDIbktumnpjggnsv6yr1IOIDJdlrvmnqkfcyssywo7JOHDKbjuvlmn' +
        'geepnw3vs5JOIDJemrtomkeeZiotv1t6',
        'ApDRY8ZsS5ShBTlXcaI05E',
      ),
      register(530.0,
        'FCRsrkZez1+GBRpmdVXwu5GCRnjaTUlp3GBRkiaUVnr5HBSjhbTUkt8IBSkicUWnv8JBUjhdVWmu1KBYjheXVqn6',
        'AHqTp0zyrFI',
      ),
      register(715.6,
        'AQkkVYtwASllUYoxASjkUXnwARjjUXnwAQkjTXmvAQliSXmsAPmjTXmsANpmWYpv',
        'AfuJQFOC',
      ),
    ],
    [ // e
      register(267.6,
        'DGNTXXWRMWWSWZcfjqrrrrEGLWWVVRLTSQWVTYcdjjjjDFLYWVVSNTSRYYUaghklllEFLeYWVRLVQQYaUYehjjjjEFLfYWVRMWQSYaVYdgjjjjEFLfYWVQMWPSYcVYcgjjjjEFLfYWUPLVPR' +
        'XdWXcfjjjjEFLeZXVPLVQRXbSYadllll',
        'Ar2W0Y6ObBctJj+StCZvIe',
      ),
      register(531.6,
        'AVTQVVbbsssAYUOTSaZmooBXUNRRZYgiiBXVMRPZYfhhBWWLPPYXghhBVXLORZXeggBTXKOSZYgggBRWKOSbcljj',
        'AKFgjeww7Gz',
      ),
      register(714.8,
        'ARTdijtuARTdikuvARTdijtuAQTdikvwAQTejmxyAQUeknwxAQUejmwxAQUeikuv',
        'ABIXlr85',
      ),
    ],
    [ // i
      register(268.4,
        'ASsmqzzqngaicfhefu17q5ATrlqvupmcWfbfdWf307q/ATrkqrsqkUWdXdbUez47r/ATnnpmtogPVXZdaTev11r/AUprqnuohRWYZecWeu83u/AUpvqnrpiSWaZhdWdu55t/AUpwqnqpiSXZ' +
        'ZhbVcs43v/AVowrnrogRZZagcUf044x/',
        'ARChO0XDnEPxJpJjwJ/oEh',
      ),
      register(534.0,
        'Ablwmghrsy/AakmQffjfs4AbilRicccr4AbnmTibabp4AZnmUgcadn1AbnmVjcafqyAallVgbYeo1AZjkUddZhi2',
        'AVPoyNf+DYt',
      ),
      register(712.8,
        'AYYgams4AXXgclq4AXXfemr3AYZgemr2AYaffmszAYZfflsyAYYffls0AYagbhnv',
        'AHqwBZfl',
      ),
    ],
    [ // o
      register(268.4,
        'GCOPltuy0rodflw/0z244/GCMNjpuzzrrhdgo6/vv547GCMOiov1xsrebgm6/rs764HCLQho110vrkecp9/uu8/6GCLPgo121uumecr9/vx/87HBLRgp143xxrfgp9/11/+/HCJRfoz62wwp' +
        'ghq/9z0+6/HCJUgow01xthdhq/swz887',
        'AhwxTzVwU1Uv0Iddg8LI1E',
      ),
      register(535.6,
        'ANnzqbf6t27ANm0siZ5s61APn2uod8w/+BHg12tgy502BHhytlcrwq3BGgvskdfysyCFgspiccpnxCFhrokifnkw',
        'AusayIB8VaM',
      ),
      register(719.2,
        'Ad5+p493Ab45p54yAb46r85xAb66s66yAb66p740Aa36p73zAa24n80yAa23l7yx',
        'AyNDWY52',
      ),
    ],
    [ // u
      register(268.4,
        'ASffu7//86u/+3t7/+////ARhdr5//98r+83wx//+/7/ARgbs+//8/x564z1//5/9/ARfar///8+z065zx+/y/8/ARdXq48/76sz74ww8/0/1/ARcXr27/75q473vw7/+/9/ARbXq07+73o9' +
        '51vt4/+/7/ASZfr0/871l44yrv26////',
        'AM7Bb/sRvNy3W3Vc4qohr6',
      ),
      register(538.8,
        'ANx/311+627BJv3wiyyqr7AK03shwpom8AL23ugtmml7AL44uhroln7AK51tgrmkk2AK/zshuljj2AK3yqkxokk1',
        'AOVc2XtTbvo',
      ),
      register(714.6,
        'AQ1zh0y3AQ0yfstvAR0xeqrtAR2yepqvAR4zfqrxAS5zeqqvAS2ydoquASzydlpr',
        'Au75Fjp3',
      ),
    ],
  ]},
  // m3
  {lead:true, vowels:[
    [ // a
      register(127.0,
        'AOWWldYZotnpw43201qp01875vut3wq/psy85+087pukDIIIQVWYYoqp15xu9yoo95v0wrv+//z/z////89zwuyxFIIFOUXXUknmpsy0vpsvv20wpr8/3731y9///+/z7y/1GKIENTWWVjnl' +
        'pnpupmkmtxqqkju628z4ry////179zvzGKIDOTVVXkmmpqrvsnmmtvqojjy2100sx1///50rqww6GKIEPTUTanlmptxtrpppvxqojn42033w6///+5zuy2wvGJIEOTURamknps3vqpqpw3rq' +
        'nv6327426//++5ytw1vwHJIEOSVRbnlnoqzxqorrx3rppz644zv22///585+y0wtHIHEOSURcomnopwyqqtow2qonx731zwu////512wx54zHKJDNTTTcmorqqrywsotz0uqns6/++/5++//' +
        '//7y060zGLLDLXRRblqrqrsxutst34xtrp2/////29///941wyz1HLLDLVQRelnrppuvtrrsszrols+8/1zz6/////0w015yIMLDKYQUdkovqpqqurmnq0ronr6/97/13///////++/+ILMD' +
        'JYPSbjosppopssomr6tmmm1//++057///////887JMMCJYQTbintqoooopmiozqihl39+/756////98/6///LNMCJWRUdjnuspopopmklrnigk789/470+//55025///MNNCJWRUdjmtuqpp' +
        'ppnkjtmhgi1/5/841586656z2185LMNCIWQUcilttppooppijtnggh0868/5/5/9860uz112LMNCIWQSciltrpnoorrjhumghiz42/5+27465+1w42/8NONCJXSTckmstqopptqgfqjgil52' +
        '95+97483542w1173MONCIZRSbjnsrpppqtrigsmgjm361935259+4/542///LNMCIZRScjntpoopqtphfsmgjm234z120544z4wux75/MOMCJYTSdknrrooprumegpigkp1y2x003//1yurr' +
        'y5//MOMCJZSScjnrqonoqtlffrieil2y1w0yxz8wyytqw114LNNCIYRQbilqonnmqsnfgvjdfj20yyzz1113x0spz534LNNCIZRQbhlqqnmnprkdhqhcfk401000sz423xqqyy36NONCJaTR' +
        'bilpqonoqrjeiqgdhm6y+y0zx8/45xqw0058KLMDIVQPWelnoolmqqngZmkdcgs1u+t4uw19xyurswy1LNNCIZSQaikqpponqqlelqidgk6204z1v3/420vv2437POMBKYWPcjkrrpopqpjf' +
        'mngehr1y5yzww6+53vs18///LLNDHTQMVajjmmjjmlicXigZWZjxvzvw1qv/tsqkkuuvLLNCJaSOZhkmmlklmkhbhodXZd5uuxvwov/vspklyxvzOMICKZpQakkrolmqmjflpfadk1tzuuqu' +
        '+40wppxux34/NPNCJbTPahkoonnpqnjdoqhbdi1wyxwwqx/xxuomuuz4MOMCIaTOaikpnnnpolgcokeadk1uxstqq05ywqnosu00NPNCJaVPcilnnmlonlidnmeZch1vxuwxsy8zytnntwz4' +
        'KNMCIYSOahkomnnoqmmgnpgaad3vr0tzt2/52vpr4/98NPKCKbZQdlltnnoqrnhiuhdcdz3v31vq0/40yon0zx9/NOKCKaXPcjkrmnnqrmihrhdacu4r7tts0/73xpq9118/KNLDIWSNbhkm' +
        'mnoprnmknnfbadzxp3sut2/62uokssu1MPLCJcWPcklpmmossololjdadn2u4uuuy/32wspzuz5/LPMCIZTPcimnmoqrsqspprhecg2zw0wyx4//923yv104KOMCJaTOeklnlmpqtqsnlkfc' +
        'bh4wvywvz6/54xqq2zx2MPKCLeXPfnlqlnruwqoqphfddp1wz/0v6/740xty/43/KOLCJZSPfkmmlorstpp/wohdbf1yv6vux7/56zsszzw8KOKCKbUPipmomrvruuopskfefu6y31vy//64' +
        '1urxzz8/MNICMaVRgplnmoqrupkmthedgyu6wuw3+/+6wprvy17/MPKCMcURiropnpstvqkl4lhgfuuz1svz6//72vqxwu7/LPKCLbSSkrppotvqsrjf4pihivw0/wst67//5wr01y1/MPKC' +
        'McSTjqqoporvtokhusligs6u7vsrz////9vu51y/LPJCMcSTktpppquvvpigtqnnl14x2vry7///90z8428/MPKCMfSSlsqrqsvusnheoommn32x7uux39/+61z6439/MNICNeRRnuorrvxs' +
        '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',
        'YAVeBWlEXmHYmKYmMZmNZmOamPanQbnRboSbpSbqTcrTcsTctTcvTcwTcyTczTc0Tc1Tc2Tc3Tc3Tc4Tc4Tc4Tc5Tc5Tc5Tb5Tb2TbzUcuVcqWckWcfXcZWbUWcRVcTWbZXcfYchadgadebe' +
        'bceZceWceUbeTceTceVdeYffaffcgfdhffhfgighifgjffjgbjfYjgXjgYkgYjgVjgTjgUjgZkgflgkmglngkngioghnggngemgdlgdlgdkgekggkgilgklgmlgmmgklgimgglgdlhakgYjg' +
        'WjhVihWjhZjhckhelhflhglhflhZkhQkhJhhHhhLhhQigWkhdkhkmhomhpnhloicmiPlkEjlAimAimBhlKilWklmlk1mj/mj/lj8kjukjjkjakjVjjUhjYijfijlkjmljjljcmjTkjOikOhk' +
        'SgjZhiihirjixji0ki2kizjitjijiiZhiSfiQdiUdiceijgiohhrjipjhihhVghQdiQdiUdiaeifeikfhpghqghnghgfhYehVdhVbhabggbgpcgweg2eg4eg2egyegvegsfgrfgpegnegldg' +
        'lefnefpffofflgfhffgefkefpefrffpefoefqffwef1ef1dfydfucfrdfpcflbfiZfhWfhVfjTekUelUekVfiVfhUfgUfeTedTecSebSeaReZQeYPdXOdWNcWMcVLcUKbUKbTJbTIbTIaTHZ' +
        'TGZUGZVFYWFYXEYZDXaDXbCWcBWdBVeAVfAVgAU',
      ),
      register(256.0,
        'DEPVlqgprnnpwo1/82127/FDHUYjlpwglhnbntp2ruy5EFFYVmklt5mqudmvkpomqxEEGYXlmkvmkt2fuvmqolr4EDIVYiojpmjmyiy3popln/EDJRaethpfhlrcxyrrrvr9EEJOadlhmhgk' +
        'tcw9trtwz7EELMdekikagklc31sprp+/FDKKfejjiZdkfiyxvqty35GDHQghjljffodwysvqmy+4GDINfelihZdkZlyo0vq5/6GDKJdcikeZdiaitmrtrx78GDKJcbfkeXdhYirlqptv58GD' +
        'KJcZgifZcjemniuvsr3/GDKMaZihfZchdqplttyo07HCJQbbfnfdcgXsrksns146HCIVacgofedfXsnlrmlo06ICIUdcgkhodhZqjiqmkq21HCITecjmhlggXnjgsnjr21ICIRecijgqiiZp' +
        'klurkv03ICIUcfdqgnhgZ6kluqos08HCIPdiemdohgboolwui0t8ICHXZhelfojjjitnuromuzICGWXefrfoghlfshvrnmu3GEFSbhfkgiecdnposmgwz/ICGdYggpjinihhlkyshfuvHDGb' +
        'Xfhogjmiehjh2okessGEGOchfldjfgcqk/snitx/GDHgYhgnkdkfchjj0nifquHDFfVdftkeonjilhyojcomHDGVceinnkijYnijtkZrn/ICHgadpmkapmhfkhyqidroICIYedppicjhcjeg' +
        'zmhir4FDHVlfwlblhnbicmrpits/JCHeeevojXmneegestmhrpICHbfeopjYppcffetrnjsqJBIaggmphbokbnhhwtlot4ICIRihmufgmoflkh0vlwu8JBIThgmtiflkdqkjxqptx8KCISeh' +
        'lukepthqnluqmmruJCISfhluifnnevmovpkltzJCITfiktlblkcpolvpjmtwJCIQgjluidjmenllyoklu2JCISfjmujckjcsnmyojlsxJCIRgjlzidhhbrnl1njluwJCIPgkkyifjkdpkoyp' +
        'kru5KCIOfjkvgihhdxnn1qjnszKCHOdiksjhlidrop1sknr0KCHPdijpikllcpno0sjmqvJCIOfklrifiicvkpzqjnv0KCILfjkohrkjfnln1qkqs5KCIMeikokknmgsnnzrnpv0KCJJhjko' +
        'ikjnjrnpvnjpy/HDGMfginjilndplouwjvv/ICGVfhmlnhinfmliwsrjxwJCIQjjknhfmmbjokxwivv6HCIRjkkmgflmaimj6zhvw7HCJVjilmfdknchmk6ynr/7HCKfgellfcmnciqr/ump' +
        '33HCKVdbmnibklknnsxzql20EDMRbZmfkepthe3t/5vk2/DEPShcvrrpvznk02/4uy//DDPYqposoqx22nxz5302//DDQmloo0w/y31u2/8590//',
        'Aeify3Jj4NTp9OZ4Mj3tiXAhii35ZrNXdxATV6JXy6xXAhhq2Qb1Sgl1/TS2HVt36UAhgt2Kg2Upq6HRNwDWm26PAhht2Nj7YvyClbU7Idp9BUAhjv2Pk+ay2HnjaQRjxCIdAhkw1Qi/av4H' +
        'ljmPXo1/NhAglx0QlBct6InhrObt7+TuAekv0PmAZt9KthNahzEEb4AagmxHdwJPgv90Xk0/KMl4AZgluGbvGRhuC+et5HQSs7AZhosHZuHRiuEBfx7JXWyCAZhprGYrGOfsB9as3ETStBAY' +
        'gqrEXoDMcp94VkwBMNk8AahsuHcrGOhsC6bq5OTTpDAbhuxKhvJPlwF+is9QaOpDAch31Po8QXw6PV0GRn4/byAbh/3Qo+Pau3IXt/PhxyNmAZg+3Qm8MWpx/Rm3HXnoHbAZgB5Un/OXs1Ab' +
        'm3JZopIaAafC6WoCQWv4CVn4LcotCXAZeC6WmBOVu19OfvGYfs9QAaeF8Yo/RZ04/OgzGYit/QAbfHBevAZgLfudAPyNWetDAYdC/SoxNUkt1KXaCSXuwSAadB/Xr3SYp1BIasDXwwCQAceG' +
        'Dew+bjkMkXEIBJYg1+AYcFAOpzNVlz1dQOHUYcx1AYcD8RpnKEgv2oPPBIWYq0AadDAa1wdqRjuhCJECQYp6AXb/+OutCDXmxvKO/GQbu8AYb+7RuvGLgx75QXbKVgy+Aad+AV11KPr7FMly' +
        'Op/AWAAZc1+QnwFJj35IZfJfe743AZb05QpwEHav47SZcOaZt0Abd89Vx4PRh3KNv3NtKMfoAZd88Ss3LKfv+Kis9Uge7pAYc76Ro3HGaq4Cbj5Qae28AZc96Ur7KLfu7Hgo9Vjp6BAacA7X' +
        'uARQn2/JkvCbrvCFAacA6Vt8QPm2+IktBZps/AAZb93SryNMgw75el6Ujl22AZc83SrzNNhv7+dm+Wmm44AZc83SqzNMhv7/dl9Xmm55AZc82Ro0MKft59ah9Ukj31AZd+4Tp8PNiu6CcmFX' +
        'nn65AbdB5XsHVTs3AQkvIjyyFEAceD7ZuKZYw8Eeo2Np35KMAcdC6YtJZav8Egl4Np79QUAac/3UpETPpz6YcrIcsm9yAadA4WrHWRs06VhwPjwt/8AbdA5YtIZdu3+WnyRm0yCCAad+5XrG' +
        'Xar0+QnwQhsvBEAbe96UrEVTny7QlvNdmiAEAdgB9btMV49DsWKUqDUaqCAZd+4LhuB9Nft9Nas+HTr+AXb9yGcs+8Pet4PZo2CDnvAXaAuEas99PcwzOXk1DCfkAZaJsFas+/Re0yNVg2FG' +
        'WcAbbkrGbrBDWj50HQi5LJVeAbbpoGXm8GYn6uHFn3LGJdAaYrmFUj3DWj70I93wDF+OAXUohGOdx/Xe7xAFbxBNpGAVSlTXGZm/kOrm8G3ELeoB',
        'IAeIAUIAOIEIIGIIHIIHHOIMaKJzQJoSEhSJeTHeSIaREcVHbXHibIjcIicIhbKsdGUcITcJydLKfNOfQ4gLZfTIiNyhKRhNkjP4iIRhKTgHhiJpjEfjHajEfjIeiHjkHgiJjiIkiGgiIbiF' +
        'ZgGigIijJfhKrkJ1gTKbHucGsbHmWJcSIWOHSEJSAKZAIfAK',
        'AAbACcAEdAFdAHdAIdAJdAKdALdALdAMdANdANcAOcAOcAOcAPcAPcAPcAPcAPcAPcAPcBPdDQdFQdIQdLQeOQeRReUReXRfaRfiSgpTgvUgyVfwWftWfqWgoXhlXhjXhhXhhXhgXigXifXi' +
        'dXidXieXifXheXhbWhYWgXWgZWgcXgfYgeYgbZgYZgWZgXZgbagfbghcghdghdgjegleglegidghegiegjegiegfdfddfedfhdfldgpegqegregpegjegaefTefPefOefOefTegcegoegweh' +
        'xehsfhiehWfgKfhBghAghCghOgheghugi6gi/gi/gi4ghqghYghIghAgiAhiGhhUhhihhshixhiuhinhhchhRhhMhhOihWihjihwjh7jh/ih9ih0hgnhgahgRhhMghMghPghThgWhgYhgchg' +
        'ghgkifnifpjfpifnifjifgiffifdifbjfajfajfaifbifciffifiifiifgigeifeiggigiifijfhifgiffiggigiigjigjigihgiigjhgkigkigiiggigfigfigeigdigbigbhgahgZhgXgg' +
        'Zggdghhghjggighhgghhgihhhhhgigehgehgfhghhgjhhmihrjizki7ji8ii0hhhggRffKefKdfSdfedfodgtdgtdgudftcfscfqbfpbfnbflafjZegYeeYecXeZWdYVdWVdVUdUTdTRcSQc' +
        'SPcRObRMbRLaSJZTIZVHYXFYYEXaCXcBXdAXeAX',
      ),
      register(345.8,
        'COGVapulTclyqrs/CMHUYorlSVhvruq+CLGUYoohQYjvorp5CLHWZnqnTUjss2o/BKLWanuvjajvrxo0BJPZam1snaixty70CGMWWipnWVcqnvu0DGIVZlkkRUgopvpvFIDWepngQVlnrqs3' +
        'JICXkrpdOYjlkjp0IJCXfsnnRRhrrpmvGGDXdoprXYmxv8s6IJCYfpnqSSgonslxHHCYdqopXXixu8x3IICYdporWXirq2s3JJBZgqnpVUgoorpxIICZfonoWVgjkqqwIGCZfomkVVemmryw' +
        'JJCZimnoUTfkmqnuJICaimmpUTfkptouJICaklloUTekmpmpIICajkkoUTejlqpqIHCailjoUScimrpoIHCahmjoUSbiorqpIHCZemjpVSckqttrJICYfmkuUSciqsprJICZhlltTRcissmp' +
        'KICZhlkuURcjtvmoIGCYeljoVRZjrsppJICZjkjsTQblwwknJICailluUSdmy1orKICbkkktVSdoyznrKICbklksVTdnw0nrJHCahkmqZWems2wxJHCZglloZXels2wxJICaimlrWVgox7sy' +
        'KIBcmmksXWfqy4v2KIBcmmlrWWhwy6t0JHCbimmoXXirszuyJHCainnoYYops3uyJHCbkolqYZntv2s0JHCaknkrZYoss0ruJHCbknktZYl0v4sxJHCclnktbarsr0qtIHCcjoksdclqrxsr' +
        'JHCbjomsdbmrsxusJHCZgnjpaYntsyqrIGCZgmipYWmtsyovIGCZfmjoaYptpxotJEDefohpeWhqowtsJGCafmhobWirqwrtIGCaeninbXgqrytvJHCZemioaYisqwtwIHCaflgpcYjppwuy' +
        'IFDcdogrfXgps2wzIDFecpirkakrx867IDEcboiqkblvt857IFDYblgnfakot559HGDWalhqeYjo2/34HFDVbmgufXlq387/HFDWamhyianzx4//FFEZamktlfmuxx4yFDIyhsry3oow/6//' +
        'JBOhgq2t6mpqy06+',
        'AM5xy3QXPBDNPXT7AL7yz5PbSCDLTaUZAL+029UhXHHQafauAL/017TiZIFKbgcaAJ8vtyNpV3yAMSTTAI3pmn50AsnnBnMoAG+tqsC4KtkfwohiAHG625LRUJFQSZXbAKKGGk9RK5+JJSUg' +
        'ALNNRsGfaai4AMNeAJQPTqGhhdj4DRPdAFPMOi9SdXV05NPUAGPNQm+SeXTotADEAFPOQm6ObTOfo68AAFOORq8ScWSfqC2DAHPQUzCajges5IVTAHQSW1BYjheu6HWTAFPRVz+VgeZq2CVO' +
        'AHQTX4Dbmljv7KbZAIRUZ7Hgqpo0CQhgAHQTZ6EcnlkxBNebAHPTZ4BXkhfv+JaXAGPTY2+Uiebq7FVUAFOSW18RgcYk3BSSAFOSVz7RfbXi1BSQAGOTU1+Wiebk3FXUAIPTV5Dgnkjq+Nge' +
        'AIPUW6FepmksBPjiAGOTV4BTlgdn7FdaAIOTU7FepljrCUigAJPUW+JitpowIcpnAKPVXAMjvss1NiusAJPWXAMgvtu5MhwuAIOVX9HYrqp0ETtpAHMTV7EUlkkwALihAIMTU8HZlklwCUjh' +
        'AKNVVBOisrv6TmwvAKOWWDQhvux+Vm31AJNVWALZrqt7MVxvAJLUU9HWnmq7KVsqAJMVV/KbpnsATiwtAJLVW/KZonpEUhxtAJLVWALYpopFWizvAJLVW/KVpnmBVgyqAGJTU7DNjhhzGNgf' +
        'AGIST4AMgddvCLbaAHITT3BPgccrCNbWAIKVV4ESjfhtHUgZAHKWU4DSkfgxLbmiADITQx4HbRPfxxABADISPx4HaSRi1/MJAEHRPw3GYSQfy9JJAEHRPv1EWQPcv6GGADHQOtzATMMZr3BA' +
        'ACHPNpw7RJHQjw58ACIOLku6QIIKezxCACJPMku6QJLNg3wJADJQOmv7RLLQkA1KAFJROnx7SOOPlHALAHKSPnz+VPRPsNGMAILSOmzAXQWOxJQSAGLRNkx9bSe6vCRTACKSHfu4cLyar+/T' +
        'AEJ0Byskj3MYaVs3',
        'xANyANwAMqAMZANKAMZARzAW4NO4YJuZQbRMhbIXVJeaLjjFegMVZIigIjjGghJcgNafNYeMYeLehLklFjmHZfNkmFlmEnoEmoEfjKciMllFqpFopEhkIjjGpmEljEmlEkiEZeLaeNggIphF' +
        'hgKPbEYdLZaMbdNYbKRXFMTFTTIcWNjWHnWEmVHeMRJBUJAW',
        'xAZxAayAayBbyBbyCbxCbxDbwDbvDbuDasDaqDZnDYjCXeCWZBVTBUPATLATLAULBWPBYTCZZEbhGdnIftKfzMg3Oh7Qh+Si/Uj/Xk/Zk/al/ck/dk+ek3djucjlZheXfZWdbXefZghciidi' +
        'hdifdidchabgXafWZeXafbbfedggfhigijhijiijiijiihhieghafhYegWdgVdgWdgaehefhihiliimjjljjjiihiigihfhighigiifhidhicgibgibgiagiagiZgiZfiZgiYfiYfiZfiYfi' +
        'YfiZfhagicgiehigiiijijkjkkjkkjlljlljjkjfjichiZhiZhibhifijijjkkjlljlljlljllillillimlinminminminmimmillijlhhkhejgdigcigcigcigdigfigijglkhnlhplhqmh' +
        'qnhqnhqnhpnhomhmlhklhjkghjgfjgeiggigjjgmjgokgpkgpkgnjgljfkiflifmjgnjgnjgmjgmjgmjflifkifiiffhfcgfZgeYfeZgfaffaffaffbffdgfggfigfjhfmhgohgqigpigmhg' +
        'hhfaffUeeQeePdeQeeSeeVefYefbefdefcefZdfWdfXdfZefbefbefaefZefYdfYdfWdfUceRbeOadMZcLYcMYbNYbPYcRYcTYcVYcXZdZZdbZddZdfZehaejaekaelaemaenaenadnZdnYd' +
        'mYdlXcjWchVceUbaTbVRaPPZJNZCLYAIXAGWADW',
      ),
    ],
    [ // e
      register(128.2,
        'BKNVimklkjlmhebZYdkuz9xttxzzx1006756xnvuuuuuHFFPbghfbeaVSSWZUWlrw1qkjq0yy234/96zwz055555IFFPagheacYTPQSTTYioq0ohflyywxvv453vpqxzzzzzIFEObgheacXS' +
        'PQSSQVhnq0ogfly00zyy576upsv00000JFFPafheabWROQRRQWhopzmfelzyyxxy465tpvy22222JFFQafhdacVRORSQQWimoxleen1xzzyy462tqu177777KFFRagheacVQNSSQQXjnrymf' +
        'gq2zz001961wtw388888KEFSagieadVQNUUQPZjnvvjeiv121005/7yuvy8+++++LEFSahiebeUPOXUONdjpyqfdi2110yy7+5vu04788888LEFSZhieaeUQPWVPNbinurgbfx01zxw4/9wu' +
        'uz244444KFFRaghebcWQMRSPNVfmnuiabn0zyxvw45yvtw233333LEFSaggebcWQMUTPOYgmqrgadtz1xww1+5wswy655555LFFRafgebcWQMSSPNVfmouhZanyzwxvv22vvstz11111KFFQ' +
        'aefebcWRORRPMTflpuiZZkzwwyvu01wpnrvyyyyyKFFPaefeacWSPQRQMRekouiZXfyvuvtty82rposuuuuuKGFOZfgfbcXSPPRPMQelruiZXfzvttrqw+2qmntwwwwwKGFNZffeadYURPRR' +
        'LPdiosjaXcxwvurrt1ztrnsvvvvvKGEOZffeadWRQQRQMQekqtiZXexurrqsy/5snpuvvvvvKFEOaffdacVRPRSQMRekqviZYhwuusrty70olouvvvvvKFEOZffeacVRPRSQMRekruhYYhtv' +
        'ttrt09zlhoszzzzzKFEOZfgebdWSQRSRNRekrvjaZgwusrqqu3zplovxxxxxKGENZffdZcWSQQSRMQejpshYWdvsqqrru01snmuuuuuuKGENZfgeadXSPQSQNRdkptiaZfxtrrtrszyroltu' +
        'uuuuKGEMYffdZbWROPRQMQekoshZYfvsrrrtt1ypmjtwwwwwKGEOZffdZbUQOQRQMQdkqthaZiustsssu3znlltvvvvvKGENZffdacVRPRSQMQdkqthZYfusttrqryyroktwwwwwKGEMZgfe' +
        'ZcWRORSRMQdjnshZYevrqrsrsyxqmjtvvvvvKHEMYgfdZbWRPQSRMQdkmsgZXexrrqqpqyztojssssssKHEMZgfdZbVQNPSRMQdimshaYfztstrrqxxqlhsvvvvvKHFMYffdYaVQOPSQMPci' +
        'nshaZgxtrrpqrz1qmgprrrrrKHEMYgfdZbWROPSRMPdjmthZYeyutusqqxzsmhprrrrrJHFLYgfdYbWRNOSRLOdjmukbYeysstrpov1xohloooooKHFLYgfdYaWRMPSRLOcilulbXcusuuro' +
        'nt2vmikpppppKHFLYgfdYbVQMQTRLPdimujaXdxttusoovyslfmoooooLGEMYfecZbTOMRTRNRdipugYXfwttrrpowuolgpsssssKHEMYfecYaTOMSTRNQcjotgYXfvsrrqpqwxplhrsssss' +
        'LGENZfecZaRNMTUQOTdjqtgZZhrsvspnq1upliuuuuuuKHELYfecZbTPMRTRNQcintgYXewstrpmmtvqmgqqqqqqKHELYfedZbUPMRTRNRcinuhZYeztuuqpouvpkhsrrrrrKHELYgedZaUP' +
        'MQSRNSdjouhZYfytrqnlmtxslhpqqqqqLGENZffcZbSNLTUQNUekrtgZakquvtolq0vrmkrtttttLGFNZffcZbSNLSUQNUekqtgZajqttsomrzvrljrvvvvvKHEKXffeabWQMPSRNQcimvmd' +
        'ZdtssuspqvzwoiioooooJIFKWdgfacZSLORTNObhmvrgaajsrtsooorxpjhnnnnnJHFLXfeeabVPLPSRNRdioukbZexsrrqlnswrlfmrrrrrLGENZfedZcTOLRTRNTfktshaaippssnmnuvp' +
        'nkuuuuuuLHELXeefbbWQLPSSORdjpwndafzsrutmnrxxskotttttJIEKVcgfacbTMNSVPQbhovrhbbisttuqmpqwsnjqqqqqJHEKXdffacaTNOSWPRfhqyrhbdnprvsqnouwqoltttttKHEL' +
        'XddfbcWQMPTUQTfkstkdbgupstqmpvztojxvvvvvJHEKVcefbdbUOOSXPQfhpxrhbdlqsvtqqrtvromtttttIHEKWcggcdeWPNSXSTbiqztmfbhxtuwwtrsvwrqsssssIGELYdfhdfdXRPTa' +
        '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',
        '3KT2NU1QV0SVzUWyWWxYWwZWwaXvbYvcYucZvcZvdZweaxeayfazfa0ga2ga3ha4ha6ia8ia+ja/ja/ka/la/lb/mb/mb/nb/nc/oc/oc/oc/oc/oc/nc8nd6nd5nd7nd+od/pd/pd/pd+pd' +
        '6oe2oezneyneymeznfynfvmfrmgolgnlgnlholhnkhlkiikigkifjihkikkhnkholhpkgpkgpkgokfokfpkgqkgqkfpkfokfmjgljgkjgjjhijhijgijhijhgiheihcihdihgihkignjgnjg' +
        'njhmjhljhkjhkjhjjgjjghigfigcihahhahhbhhdhhdhgdhhchhchhchhchhdhhehhdhhchhaghXgiVgjTgjTgkUgkUgkTgkSgkRfkSfkUgkXgjcgiggiighjghihhhghhghkghnhhphgqhg' +
        'phgmggjghhghhghgfhgfhffgdehcehcehdeheehhegmfgpggrggtggthgsggqggnggifgaehReiKdiFcjDdjDcjGcjLbjRbiZbhhchncgqdgrdgqdgmdgfcgWbhOahIZgEYgAYfAYeAXeDYe' +
        'JXeRWeZWecWecWdZWdTWeOVdKUeGUeCUdATcATbATaATZBTZJSZTSYeRYnRYtSXyTXzTWxTVrRVfQVROVEMUALUAMUAMUAMUAMTAMTAMTAMSAMSAMSAMSAMSBMSDLSELSFKSGKRHJRHJRIIR' +
        'IIRIHRIHQIGQHFQHEPGDPFDPFCPEBPEAPFAPFAO',
      ),
      register(252.4,
        'GCOdaWTSTRmtjiinqpqvttGCQgYRRWVUlphdkornqtttEDYfZPPVSZpnldnropuqrrEDUhdOOURepmmgortr0tuuFCWgbRRWReplkhoqpttuuuFCWedQQWSfqmkhoossvyyyFCXddSSXSfsj' +
        'finopuw0zzFCadfSTYSkrmgs0x0/2755FCZcePQYQgrjdnqsqyu0zzGCWbdPPWShshdjooovt1zzFCWcbTTWXjsgdhllmruvuuGCVabRRVUhrgdhkllsstttHCVabOOVQfwmimnrrstzyyFC' +
        'XabSSXVhtjjptpqvtsttFCYaaTUYTitjhrpoouotuuGCXaaRSXTjsjglokrqvpqqFCXYbSTXThtjiopmptrsssFCXaaTUYVjrggmokorsoppFCWbaTTXWjricjllortnnnGCWaZUUXVjticj' +
        'mknpmkllFCWaZTUYWjrjelmmrqqlllFCXaZUVZVjtlgnmnrrqlmmGCWaYUVYXiumgmmnqtolllFCYaZVWZXitkiqoqqsnnooGCYZZVVYWhrnkvorruqrrrGBVZZSSYVeustrvrw1rrssGCVa' +
        'YTUYVftpltqsssqlmmGCYZZSTZTirnlvqrrsqoppFCZZZUVYUltooxrtsuqpqqGCUaYPQYUdrqqswqstttttGCWZYRSZUgrqsvsrrvomnnFCYZYQSZSjqnlsoorropqqGCXbYPRcVhrontoo' +
        'qvrnooGCWaXQSbUjspptrqrupmnnGCXZXPRZTkrolvqppsooppGCXZXQSZTjsnlsssrsrmnnGCWZXOQZUfrkjsvtuvtqrrGCWZWOQaUfqkhp00zvrnooGCZYWPQaUkpkjpzsutprssGCaZXP' +
        'QZSfmgfpvyyyvtuuGCaZWPRZUhohhp026/zwxxGCaZWPRbTimfgpu18/4344GCZYVOPYSglddlqr314///HCZYUNPXQdldbjqt53z000HCZXUMOYRenfempqx0yvwwHCXYUMOZTdpgbmqtzz' +
        'zxyyGCaXUMOYSfledjqqxxzuuuGCZXUMOYSfmebirp1x0xyyHCWYVLNYRbnfclqsw0rvvvGCaXUMOXRfngdionxwutttFDXWUMOVQknlmmqnuqqsttGDXYVLNYPfpidnuqywpsssFDYYVNOY' +
        'Qjrjfmqsyyl2zzDEVTSOPSTkkhmtmvtinrrrGDZZVKLUMgrjejrqzpitttDEbZWMNUPlwqmqspxofuvvDFcXVLLTTmvpnmnlqneoppDFbXVLMVWmysnqqmslbmnnEEZZXKLWSp22joqnulbp' +
        'qqDEYceMNZPuzujlrkqmejllCGancOPUNjtieeoouymnnnCHZcgMMSNguuvqu25yrpppBHYilQQccjvsxu4+/7yrttBJZjobbitp448766/8xrss',
        'AONg5RBXWhcWjxxHXovAOeAOLh5OFXUgJVgsuHVlu/JdANOi4JGZReIWgmuJShs9EYAOQo8JIeXiQevqHRfkq/PWAQT3DPSnk0cyC/Yt5Heg6MASW9IWaus8o9OKp4JXqwKVARXAMZdxxBvA' +
        'ROv+Sgx7TdAPY/NXcst5r5JQu/Wlz9KdAOW6JRUlhzcp09Ohs8EKNfAPV8JTYup5ix/9cw8Mbp7OAQV/JTcxu5lyA+hxAPgsAPAQV/LYb2w4mw++hv+PhrAOAQW/Pdd+2Qs6IGs0Kd0xJVAO' +
        'W+NYc1xYntyH00FXws6OALV7KOYmmeZem1DUg09QVoAMU8KOZpovahqvMas9MZl3AMV8KOZqotZgpuLZt5PWkyALV7IKZjloTZlpHTmzFParAMT8ILbkpxWgqpLZq6MYj4ANU9KPent1bnww' +
        'ShvATguCANU9LQepsycmtyRfu+TdtBANV/MSfst2fnv2UkzBYhxFANV/MSgtt7gnw4TmyAWizGAMU+LOdqqtdhn7Ifr2PYo2AMT9LQbtstfikADbnyMSevAOT+OXf4zLr5AFWw1Ifu9QAOVA' +
        'QZi51Kv5+Icw9Kjv9RAMW/QVh0y5qy0OQp1Ebn0IALV9NTfvv0mqqSHbt0JSYvAOWARak61LyIUSb3Bb2CNkAOXCTbn73R2JTcf/Ji6FTpALW+PRjupygosoHTo5MQewAKT8NQgul5gquuFV' +
        'n5PRevAMU/RWn1tGp4B5Wo6Mku8PAMVASYp3zHv9E3Yq8Qmx/QAMVBTZo42I0/GwYp9QmxASAMUASam43J2BKyaq+Qny/TAMUAUbo74M3ERGap+Rp3FaAKVATYp42E1/L3Lf5Mjv8MAJV/SW' +
        'o21B1+IsGX0Fdl1GAJUATXq21C2/IrDXyCci0HAJUBVZt53G5BLo/MpGdl7LAJTBUZt64I6CMn/NpGhd1DAJTCVbs96L8FPtEUzO1TiCAKTDXeuA9PAKXyKZxENfsLAKUEZgwEAUFQd5NcyD' +
        'Tk1SAJVEZgyGBUHQa5Ng4NXq5VAJVEZgxFCTGOY4Kf0LXn5RAKVGbkyKGZMXmDUm2PerBZAJXHcj0JIbSboJZu9Yl2OlAGYCXat0+a4SmY7Bf21NYqAHVEZfvA/VBSgSSVtCpmCdAIXHdjyF' +
        'EZIanMp2H94fcsAEZEZcs48X0LjK4PtACVoxAEVEYgs88Q5NZ7/SqDQauDAGYJfo4DNXjkrR4/b3CSn7AFfKgn5FQZfoxU06Yz5Lf1ADcGahy4IKUdsMdnEWgq+UAEWFYhtxCHKXuKYm+Xgq' +
        '9SAGWGYkqzzF3+HJm5Jm14FiAHW/ThjzvB2+MMp+Np12FjAHVtOcYxr8z/QSgCSPsstnAHSkBWRthvRch/ZFpIcDkmAJPQwQPfcwMci5X6gEY5Oi',
        'IKPIMWIMVIQLNUJSVIcVOoQMrRLYXGaYIcYJQfJobHwcJmcFqcHtbIhcGgeHidHkeFggHqfGnhFZjHZiFpgGmfIQjHajIpeGggJZhFehJdiKakHamHklFknEinFioGipGeqKdpLXrFgnHbmK' +
        'QrIekNwbLUhLagQ4UNUZTaSSmMLkKMcLOWJKTIMQEPMARIAO',
        'ASiASiAShAShAThAThAThAThAUhAUhAUhDVhGWgIWgKXgLXgNYgOYgPYgRYgSZgUZfXZfZYfcYffYfiXflXgoXgpXgrXgqXhqXhlYhgZibahYahWagWbgXafabfcbfeafdbgcchYdiVeiSfj' +
        'QgjSgiXghffgoefudfxdexdfweftefqefnefmefmefoefpefqefsdftdeudesdeqdemdekdehdegeefeffeegfeieejeejeeieehfeifejfekfekfeigeggeggeigdlgdogdqgdrgdrgdpgd' +
        'nhekhegiecieZifXieXieYieZiecheghelheogfrhfrgfqgfmhfgheZhfTifQifRifTifXifaifehfjggnggpfgqfgofgkggggfcgfahfZhfZhfahfbhfdhfehgdhgchgcigdigeigeigcig' +
        'ajgZjgYkgZkgalgclggkgjkgkkglkglkgkkgklgjlgjlgjlgilghlghmghmgimgjlgjlhjlhimihmihmjfnjenjdnkdnkdnkdnkbnkZnkYnkXojYnjbnjemjgljhljgkjfkjbkkYlkVmkRnk' +
        'QnlQnlTnlYllekllhlsflwelwekrekjfkbgkUhlQilPikThkbfkldkyak8Zj/Yk8ZkuZlfanUboPbpPapSZoaXodWnhWnjVmlUmmTmmTmlTmkSmiSmgSmeSlcSlaRlZRlXRlWRlVRlURlTQl' +
        'TQlSQlRPkROkQNkPMjOLjNJiMHgLFeKDcJBZIAX',
      ),
      register(337.4,
        'CFVUWVWl4z0y5/99BLSRNNXhqypr3800BMVWNNYopzos1/87BLWZQOTozypy2/11BLVXQOUqzzrvz775BMTWPMQlrnjw//zyBLUYNKOkpomu5/wwBKRVRPSntnmw6733BJQTTSVpvols5645' +
        'BJQSPNPfjeZgqqssDHQTNJMegeblssttEHPTMIKceidjytrrEHPSLHJedidhwpopEHPSMIKddhdiyoppEHOUOIIehhgirppqDHOTOJKhkhcmuqqqDHOTPJJfihfmurqrDHOSOJKgkhcluprs' +
        'DHOSOJKhkgbjsorsDHNRPJKimgbirotuDHNQOJKimgbirouvDINQPKKimfajspuvDIOQPKKinfbjqouuDINPPKKjofbiqqvvDINQOJKinfairpvwDINPOJKjneaiqovvEINSPIJgleajsoqq' +
        'DINSPIJgmfbhroqqDIORPKKipfbmtouvCIOPPKLjrebnsntuCJOOPLMlseaounuuDJOPOJKipfajrorsDINQOJJhlfakroqrDJONOKLkreaipmtuDIOQOIJhmgahpnstEIOQNIJhnhafmotu' +
        'DIOQNIJhmgZfnquuDIOQOJKinfYiootuDJOOOKLjqeYhpouvDIOPNJKhmgYgopwwDIOPNJKhmfYgoowwDIOPNJKhlfXgnovwDIOPOJKineXhoowwCIPPOKLhmfXglmwwDIOPNJLgjfXflrvv' +
        'CJPMNLMjpeXflmvwBLQMPNPjocYgkkuvCJPNNKLjoeWemnyyCJPOOKLipeXelnxxCJPPPKLjodWfnnwwCIOQQLMjodWgnnxxCHORQLMhkdWgnqvvCIOQQMMkpcWgppwwBKOLQUXrsddnw133' +
        'BKOMQQSmpbZgopwxCHNQROQnuhhnwwuvCINLPSXrzkit2378CKOKOTay6wt66777BMOJNWg6/ur139//BNPKOWg87pr1/+//BOTPRUa14vxy2/34BMVXUQTw7xvp2/yzAOZaTPTt382tz344' +
        'ANecWUYr0wllry76',
        'AQv9vmkDH/331W/CAKx4shXZAowJQX3LA/11phXTyztWiLwKA840nfXSowpWmDr+A842ngaVpDvRnDt+A647omfYvG6LsIy+A649pogawG7exTt3A68Hsske4PIF3Ns4A6AQ44cVsJ85+MHP' +
        'A5DZNLPRpC31AQHRA6FdUXVb2NOFaq0+A7FeXeYd6TROau06A8GgYhae8WUUdw36A8FgXfYc6TQRisz2A8EfWcXd3QONoqzzA7EfWaWd3ONJkpxyA7EgWbWe5PNJmszzA7EhXaXe6QPLmu24' +
        'A7DiXaYe7RQNmu17A7DiXaZd9SQOmu0+A7EiXbad+TRQnv1AA7EjYbbdAUTTry5FA7EkYcbdBVTWt17GA7EkZdceCWVXu28IA8ElZecfCXWXu28JA8EmZfciCYXWt37IA8EmahcmBZXUt45G' +
        'A9Emagal/YVSq22BA8DmZdZi9VTRmzzAA8DnZcag/UTVn01CA8DoacbiAVTYp12EA8EpbfdoAZZbs45HA9EqcgdqBbbcu77IA9EqcgftDddfv8/LA9ErdifuDfgfv8/KA9EsdjfvDhifu9+L' +
        'A9ErdjfvDhiet89KA9ErdifvDgget89KA9ErdhgwDffft7/KA+EsdigxDghgu9/LA+EsdjhyCiihv+ALA+EsdjgzDhhhv+AKA+DschgyBffft7/IA+Dscgdw/dcdq47FA+EtdhdzCfffs7+J' +
        'A+Dsege4Fediu7HNA+Dreee6Gbais5HMA9Dseff7Fedkv7IMA9Dtdgg6Eedkx8ILA9Dscgf4Ccbiu6FHA9Crbfcz/aYco29DA9CpZeZw9YVTiz2AA+DkYcay/VTShy3CAAEcUWYyBQLMbtxC' +
        'A/DeTTSyBRKLbtq/A9BdMQNq5LGEWqjzA8BaIKMr3FC7Sqk1A9CYGDKv7FFySvrBA/DWG9Jz2DKvRyzEAACUC05wu/GsO4/BA/+R4no6j1IwLyRvA+6Jvjf3bwEqIxOxAB8Bxpm+etvhYxH7' +
        'AB9/0us9hpuoZzG8',
        'IASIASLANWCJfFMdMNeKOjMOyRMpWLZbLKdQIeRJcQUhJbfNWgHchPehRghPhgOjhMmhJmiIjiMiiNbjOaiMffQkgKoeGjhNdiQliKejTbjPaiMeiSjgMcgPdiRdhRggQcdPZeNpeIvcJmeJ' +
        'nfHmeHjcLbaMkcM3bGvbKjVIoVIyUJ2WJ1UKqMMTAOIANIAK',
        'AAOAAOAAPAAPACPADPDFPHHPLIPOJPQKPTLPWMPZNPcOQePQfQRfQSfRTeRUdSUdSUdSUdTUeTUeTUfTUhUTjUSnVSrVRvWRyXR2ZT0aUvaWpaYkaZgbbcccZdeWefSfgOfgKfhIfiHfiHfi' +
        'HfiHfiIeiJeiJeiLfiOfiRgjUhiXhiahhbggbggZghWghWghWhhYghahhbhgchgdhhdhhehhehhehheihfihghhghghhghhghhgghghhghhgjhglhfmhfmhfmhgmhgmigmigmiglihkihkih' +
        'jihjihiihiihiihgiiejicjjbjjajjajjaijaiibiichhehgfgghhfigfjhfkhfkgelgemgdogdogdngelhgjhhhihfiidiidiifihhihjihkigkihiiigjiejjdjjcjjcjjbjjbjjajjaij' +
        'aijZijaijbijeiihhhjhhjhgjhghhhfhhdhhchibhibhiciidiiehiehiehidhiehhehhfhhghhfghfggefgcfgaegYegYehZfhdfhhgglgfpfetfcwfbxeaveasfcpfeoffmggmggmggngg' +
        'nggnggngfmffmfflfflfekeejeeiddfdddddbdeceedefgeekecqdaxdX4dT9dS9dR6dS0dUvdVqcWmbXjaWjaVkaUlZUnZTpZTrZStZSwZRyZRzZR0ZR2ZR2ZR3ZR2YQ2YQ1XPzXPxWOuVO' +
        'qTNmSMgQMaOLTNLNLLHJLBGMAEMACMAAMAALAAK',
      ),
    ],
    [ // i
      register(127.4,
        'AYUcnwqszy0tnheZwnrx231rut2kohu/7/7/8z6+8/68EGFYipnuwz8trkeWantxz30siZm2v2q44////2y1////FGFXhmnpyw4pmeSUWhovy4zriYn0xuq26////yvz////FFFXgmkpxu5o' +
        'jdQSVhmuw2vndYo0xwt458//8tqy////FFGWfoiqxu/nibNQXjouz1tjYbr19r44+///6sq/////FFGVfrhrxv/mjaNPXjot0zrhVbs14s15////7sn8////FFGVfrhrxu/mjaOPWintzzti' +
        'War03sy3/////wq8////FFHVfsirvu6lhYNOYjot2zpfVcu3zq369///0rt/////FEIUfyhruwukeWOMbkouywmdTh0wun/29//5qp388999GFGUfoipotkfWLNUinswwjZRkxurqz7//8wm' +
        'q7877980IEGVgoippqkgWLNTgnrw0mbPfwtvoz79//8pm57/8791HFGTepioprlhVLMRdjoyynbQYpvzlu3//81oiy297564IFGUgmjqoqjdUMKUglqvynZNcqxyow4+/64rm0496782HGFS' +
        'eqiqnpkgULLSclmyznbOVi40nt0+/81vmv2+9645HFFRctgomoigUMMPcjou1pdQTfw3qr28/82zpqz89868HGFScufnmoifUNOMakprwrjVPcs5rvz99/2zsk149553HFGRbthonnheTNLP' +
        'bkpu5qfSSfzwts19/81xrqz57627IFGQbwjnnmidTOOMbjns1rjWObuust0+9/0xtox66762IFGQdnirnmjdROJRblo36pdPRg0pup15/51uqv0+5523IFFRdmipnmidROKRblp1+peQRgyn' +
        'srz5/41tpxy74422IFGQcoinnmibRPLQakpu/qhUOcwowoz3+7yuqsy83611JFGQelipnnidQPJSalqz/peQQgymyoz2/40snxy85301JFGQdliqnmhbPPIUbmq1/oeQRh0nuqz3/21snz08' +
        '5523IFFQcrhmmmgZRRNQajss/vnZMVpuroyz8/zvur1+9581IFGQbnjlnnfZQRMSaltt/tmZMVrtsowz8/0vtry//683JFGQdlipmmgXNRJXboq18phUMbuntpw2932tmxv/9540KFGQeijp' +
        'nmgZNRJYcpr17ohTNdvnost5750rlyv/5532JEGPcngkmmfZPSOQakuu61mdNTruymu66/530u94//98JEGQckhimngdQUOQaktw19meRSmxsjvy6/72xr71////KFHPdjhmmlgYMSJVaorz' +
        '0siZLXrrtts4+80vsty//8/6KFGPdkhlmlfZMSJUantw0ukaLVqs5ms69/1yxtx////8KFHPejgnllfZMSIWbps01siYLYrquot38+2xsux/+8+7LFHPfihnmlgZLSIXbqr21rhXMasppts4' +
        '882yrxy//9/8LFHPfhgollfZLUIZcrr22qgVNbsomxs2/72wqw0/9886LFHPgggomlfaLUHbcsr24rgWNctom4t2+62uqw2/8/9/LFGOeigmmlfZLTIXcrr11shXMZsqput2+74zsux/98+8' +
        'KFGOejglmlfZLTJWbpryzsiYLYsrspr4960xrsy/+9/7LFGPeigmmlfaLTIXcrr11rgWNatnmrr3/41xpw0//+97LFGOeigmlkfZLTJWcprz0sgWNatoopr4+4zwotz/////LFGPfggollgY' +
        'LTHbdrr24pfTOfvniys2/11rl55/8966LFGPfhhnmlgZLTIZdrq24qfUNevnivs2/32sk13/+977LFGOeihnllgZLTIWcpp02qfUNdvoktt4/31tky1////9KFGOdjimlkgZMTJVbopy1rfV' +
        'Nbvnmps6/41wltz//+++LFGOdjimlkhZMTJVcooz3qfUNdvoktt4/62wluz/////KFGOdkjmlkhYMTKUcnow3pgVNcuonqu++61tkry///99KFFOcnjklkhYNUMRckot6riXNZtorns/4/1y' +
        'ppx///9/KFFPcjmmllhXNTKWemoy/leSOkwolz23/54qm09//+/7KFFPcjommmhXNTKXfmpx/lfTNnxrks30/42pk43//9+8KFFPbpplnmhXOVLTdkou3njVOfzqm8w47+2wmuw/+979KFFQ' +
        'bmplmngXNUKWflow4mfUOlwpivy3/6yqkx0/8/7+KFEPatnjnniZPVLTdkptzpnXQd5pkuu/9/56stx/////JFFQasllmogZNUJVekptzmiVQj4nnu04/93qouz//8+9JHDTcuipmogWNQLX' +
        'glqzuobTR0tkqs25/5wnj08////9KFEXfnjqlofTOTMejptutlZRewmpsw5+9ymjv2///9+6JFEYfmkonpeWOVNclpvxyncVgwsm0w8+/4tpv2//////GHDVduiqqqjkTTQVjouy02qfXk0q' +
        'o4w4+//6zt//////FHEVevjqqtjiVTRYkqu020qhaq0vr1139//5yw2/////FHEWetksqtlfYTUZlqw353sjbo0ysz448//3xv9/////EHEWevluqvndYUTbosy272sldq0wty+79//3w09/' +
        '////EHEWe0nupwoeXVSios137zrlfyyxy3+////5x5//////EIEWf/ntrxqfXaRctsy2/0snh0/z718////4x2//////EIEWg3msv1rfYeUYnvx1/4wqj33wz/29///759//////DHFWgzkq' +
        'x7sfYcXZnx12/3rmh279039////+3///////DHFXgwmq6/rjaZWdls238yrjfzsru1//////0++/////',
        'Agu9Y0NgFdujf2BLXtEd0RcY0/FWh+tIqKtaw7QYeh7VAitCd5Z1QuU5WvFLZsFg4LYn7FIeGB3IvLrjr5IS6e6WAjtGg7g4UyR9YxGNZwJn+PdwDNX2OFE17RWks69xRyKWAjsGe6g1VxO5' +
        'Vs/JTrEh5IVq6/OwK0+XxJiO0FVfHmCbAirFe3g0XwJ4Ur7JQpDe3FRp45KvNq9VwQnf3FSdGmCdAhrGe2h0Zyw4Vt7KRrEf5GTr66M0UqKXzVub5ITkLqHkAhqGe3i1azo5Wu8LStGh7JVu' +
        '89P5buOb4Wye+NYoOuLoAhqGe3i1c1m5Yv6KSuIh9JXt48Q3ouYg5WAoDOXxRyPsAgrGgAi5i6sAf08KUzNlDVnw28Q1vvro/cDLHPX7W4XyAhtFjOkAmEuKi1DKhBa5GZsv375xyvyg/cAK' +
        'IOV5R2YvAhuFkOkAlFtJg0EKkCc6EWpq8ayinKpHrZ/37Iu45QqUAjwHlRoFpKyPm7MTuLnFVj7KNjK0Jb3a4oFkx/kDoFiHAkxJoUrJuO3Tq+RY0RtOarBLTpP6NhCkHuLn0KqOwOrLAlyN' +
        'qWvNzT7WwDXh7Y0TjwGTXrX8VnGnD0RvFMyP2VzTAn0SuZ0T7cDh8PnwNrKn8OsBBTopAbxXzqFm/HsGxPwMAn2Uva2U+fFl/SqyPtOq9QtBBTnr+atSymDg8Jq+sHrGAo3Wxi4WCkJsGYy6' +
        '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',
        'AAKAALADLAFMAHMAIMAKMALMAMNANNANNAOOAPPAPRAPRAPSAQSAQTAQTARTARTASTASUASVASVASVASVATWATWATWCTWFUXIUYUTZkTavTb3Uc7Vc8Wd5XdyXcrXcnXdlXdmYeoYerZftZg' +
        'sZhqahmagkagjaghafgbgebfccfabeWbeUbeSbeSceUbeYceaceZdeXeeWefYeebefeefhegifhjfhifhifhgfgefgbfgbfgdffgfgjfhjghhghffgffghfhjghjghfghZghUggSgfRggSgg' +
        'UhgVhhYhichiihjmiioiiniikjihjicjiXjiRjgMjfKjdJjcMjeRjfWkhakjbkjckkbkkakjZljaljcljdljelkflkgmkhmkhmkgmkgmkimkknknnkpnjonklnkiokhnkgnjgnkgnjfmkemk' +
        'emkfmkhnjinkinjjojjnjinihnihnijnjmnjoojpojoojmojlojlnjknjjnjinjimihmigmifmhfmhgmhgmhflhdlhblhblhdlhelhdlhalgYkgXkgakgekghkgikgikgijgijgijghigeif' +
        'ahfYheYhebhehhfkhgkigghfZgeVfeVfeYfdbeeeeegeejcfpbewbd1ab5ab8Za/Ya/XZ/WX5VWuTWjSVZPTUNRSMRRLQRLPRKNRKMRJMRJLRJKRIKRHKSHJTGIVGIWGIYFIZFIaFIbEIcDI' +
        'cDHcDGcCGcCGcBGcBFcAFdAEeAEgAEhADjADlAD',
      ),
      register(254.0,
        'ARlt1ucUj1/1zt12+//47/AMclmocQfn9soh6wz+zvv5BMZhkmVNYj/umg3t472vpyBLbfkqVLTj0shaors47tl1BKcdinUKQlytfZmor35shyCJYcgmTKOmsveYmpr4/ukyCIYbgoTILkqz' +
        'ibsrw5/tt0CIYbhoUKLlpwfarpt3/tmzCIYbekSJMgnpaXspmy/sjxCOajffLHakvgcmms0/sh64BPiiicKVisofhr33/0x5//CLigcaHQennXalusyxkuy4CLjgbYHRenmXaiup0umty2CK' +
        'egbYGQelpWZlsnwxorv4DKdgbXFPdlrXaopmxvrpu6DKfedWFPelqWakrm1spox4DKffdWEPdmrXblpn2spnu5EKgecWEPeltXblro6tqmz4DKgedWEOgktWciyq7sqpz4EJhdeVENhkuWbj' +
        'yp6upsz5EJgeeVEPfkvVbk4o8wqp08DJideUFOgjqUciurzopt02EJhddUENgjsTbjrrzrpuy3EIfddTFOgjtTbkypztrtx4DIgddTFNhjtRclsszqrsz3EIgedUENikvSbl2rzttuy2DIhd' +
        'cTGMhjtPcivsyqqtz3DIhdcTHMhiuPchqtzpqsy4EIfdcTGMgjwRbkyszrttxzEIeecUFMhkvRalwr1stsxzEHeecUFLjjvRal0sysssywDHhebSIMhixPbhxr0qpsxxEHeecUFLijtSamqq' +
        'ysqruvEHdedUEMhktTZmrqysqsvxEHfdcUGLijuTZlwuvursyuDGgebTILgjsSZhxsvrsqwuEGeecUGLijtTYkxrtuqqyuDGfecUHMijtUYj2qtusrwtDGgecUHLijuVYjuostspwtDGgecT' +
        'HMhjtWYlrotsrmvsEGfdcUGMhjuXXlomvqrnttDGfdcTHMgjuWXjrmupqnurEGfdbUHLhjvXWjplwornutEGedbUGLhkzYVlokxprnuuEGccbUGLhl0ZVqijyqqpvwEGdcbUHKik0ZVlmjuq' +
        'vmvuEFedbTILikyZWislupwlxtDFfebTILjlvZYhzmtpvp1uEFdcbUIJikvZYrkivpnpvwDGcccSIKhjuZYmpkwpqqxvDHeidUGNkopWaiplwqxp1vDGcbcTJKilrZYpjhsljwuwDGeecSKL' +
        'kmqZZh6jwnwv2wCHehcTKMknnYbi/mypwv4yCHabdSLNitqaeljktqn032BJaeiTZTtyysrtvy0x285/ALbokXeaz/8djyot0v1143AMbqqedhy4vagxrszvz6/7AMds4iXb00tfkopvz189' +
        '+7ANewzjZYw1xowqsz//5+//AMistipUr2/0wnv4321//8ANnntfcT0y685qrv5/+5//AQljyqldrz/89yx3/995//ARiluxray////q5////1//',
        'AKpCplBINPkrg0wbtQz8aqAHkHlNtx2M1ev78kyOzBGeAImMmTuz4OYfy923yxt5AVAHkLiPpvxIWWp0wbvMzJbkAGgLgMlrtESRkvrXsExFYgAGfMiOlrvFWSmvrXvCuCceAHiOpTrw0Lgb' +
        'v53iBP1RryAHjPsXtz2Sjm1+7pJa/az5AIkQudvz2Wis4+svLgXp0/AJmTvgux5Yev58m+OcYu2WAKoc0hrwCchx5ssHeXowUDAJnd0hnxDcfu2gyHhSnvQxAImczfmwBbdsycuFfMirMrAK' +
        'md1hr0Hhiz7j0NpWr7V9ALng3kw4Mor6Dt7W2j4EmJALog3kv4Opt6Dt8W2k6GoMALog4kw5Qsv9Ev/Z4o9KuQAMog5kw7Quw+Fw/Z5q8LuRAMqi8nzAV04EM4OgQ2HV5jAMqh9mz/V14EM4' +
        'SgO0HX3iAMqh9mz+T02DL4TfNzFW3gAMri/nz/W25FN6WhQ3JY7lAMri+my/W22EM5VgN1IY4jAMsi+my/W31FN7ShM0IZ6jAMsi/nzAX42GO+TjN1Lb9jAMsiAnzBY51HO+XkO1Lb+jAMth' +
        '/ny/Y30FN+VkNzKa+gALuf/nx+Y3zFN+WlNzKZ/fAMue/nyAY5vIO/nkOzJa/gANufAp0Db8vNTE4oT4NhFpAMve/p0Cb6tMRD8nR2LgDnAMwc+nz/Y3sIP/FmMvIa/jAMvc+o0BY6sNSC+j' +
        'PwHcAlAOwdAr4GcAxVaJCrZ6UrNzANwcAq3Ea+xSXG1oV3QpIuANxbAq3BZ8wQVFznS0PkErAOycCs5FdB0VaK3sc7WyN3AOycDt6FdB2WbMBub8VxO2AOybDs6FcB4WcPMxb6SvQ2AOyaCr' +
        '6EaA3VbPNwX2NsNyAPybDs7GcD5XeSPzb5SvR3AQzaDs8GdE6XeSQ1d6VxT5AQ0aDt+HeF6YgUT3e8YyV6AR1bFwBMhL8enab+kFi7cDAT2dHzFRlR+kuikFqNqKlQAT3cIyEPmQ/jtgiFqO' +
        'rImPAS3aHwDMjN/epZfClJm/iGAS4ZHwDMiN8dnWkBkGi/fEAT4bKzFRmU7ivflGqLjPjPAU5cL0GSpY7l1rmNyToasdAR5aHvAKhQzThAi8fmrjlmAU6bM0ESoZ7j1tmOoSqeqdAU7bP2JT' +
        'tbEo5roY7axi1mAS6aKvCKjI1TWB0mFnApCqAV5dP2GTvo+zG93e7m+l+oAU3aNyHMtQ808z7c8e5WxXANzP/h+zsGtJbBauLi1V1QAIwE2SHFe4g+LEvBb0Dg7UAHu9xAI+Ryc5IBn8UyCS' +
        'mDAHu1O1I3FsZ2D6jxWyR+i9AIsqJqAx/fUyttm3YzIHe9AJolIotx5Y0QfS76QwMTeCALdgxpyxxayIbD9FMoMWb3ALZZunQx1drQeuGWmd7OAS',
        'LAZKAVKAOKAOKALKANKAOKAQKARKOXnNLlQJmSKdUKZWQeYJebJedLffHggGegLjfJigHhgIhgIhhGlfLmfNjgJhiIjiIqfRgjJekJjiKmfPhiFihHjhIjiIhjFjiJiiGejJYkSdjJhjIjjL' +
        'ZjQehPujKWfOldQqbPSTHhLNwKI0KExIEuFFnAGfAGZAGXAH',
        'MAGGBHACIAEIAFJAGKAHMAHNAHPAHQAIRAISAJTAJTAJUAJVAJVAJVAJWAJWAJWAJXAJXAJXAJYAJYAKYAKZAKZAKZAKaAKaAKaALaAObARcBUbMVaXWYiWVnVVmUXkUZkVamVaoWZpWZoWa' +
        'nXalXbiXcfYedYfcZfbZgaagaagcagebgfbgfbhebhdchdchfdhhdhhdhgdhfeideiefiffigfihfigfjggjhgjifiifihfifgjfgjggiigikfhlfhkfhjghjgiigiigiigihgihhihhiihi' +
        'ihiihihhihhjihijgikgilgilghlghmgimginginginfhlgijhiihjhijiijiijjijjijjhjkhjlhingipghrghqggnghjhihhifijejjejjfjjgjjhiijiikhimghoggpgfmgfkhgihgihh' +
        'ihhihhjhhjhgjhgihhhihiihjhgkhglhgkhgjhgjihiihiihiigiigjigjigkigkigkifkhfiifhifgiffigejgdjgajgZjgZjgbjgcjgdigeigeiffifhifiifiiejiekiejiehiefiecie' +
        'ZifXifXifaiefhemheshevifvifrhekhddgdXfcWfcYfbeeblebtecwecvecqdajbYbaXWZXTXWUWUVVRaUOhTKlTJpSHsSGwSEyRE0RD0RC0RC0RBzQByQByQBxPBwPAvOAuNAuNAsMAqLA' +
        'oKAmJAkIAiHAgGAeFAdDAbCAaBAZAAYAAYAAYAA',
      ),
      register(345.4,
        'Ag/6cu/6p/s6/7qwAfqicZ1/s/w/////AfviaXz7p/u///3/AerkbVv2fzn7/5y8AdotZO17f4kz/814Aan1eRx3f/k3/6w/AalzeRw3e/j0/7t4AZjxbSu2e/j1/8v4AYk1bSu1f/k0//x7' +
        'AZn2YTx0f2n++/7/AYlrPU25ozi7+5t/AXgpMRz9mvdz//t5BXgrLRw9hsb0/8q+AWgsMTs7mpc2/6r6AVkwRZs2quj+/53+AVksRZs1rul8/42/AWisUXq1num5//0/AWhsVWr0jxp9+/t/' +
        'AWhtUSq0hvl2+/t/AWgtZUqygxl8//v/AWhtYSrygxn///v/AWhsbTpzgvk7//x7AWhrXTqziun///v8AWipZUsyhxl7//07AWisWSryjup8//w/AViqWSszgxl8/+x9AWhpWUszgwn///w8' +
        'AVhqYUtzfxo+//x7AVipYTu1ivp6//y/AVkoXVt1mwn8//v9AVkoYVt2kvo6//v6AVlmXVt2nvl9//w/AVmlWWu2pul+//s5AWnlWXv3qyl9//u7AVnnXVu6pxk6//x/AVmnYWu8rxm6//x+' +
        'AVloZVv+ozl49/u7AVmnYWx7t0n5//y9AVomXXv6wxp/9/56AVomXXv+7yr8//32AVolYav6/wq///06AVrlZZx+/wp8////AUpkZZx+2yq9//3+AUqkYZv92xp5//87ATslaXy/v1p4//t3' +
        'ATrmaWy/w1q4//y7ATymaXy+v0r///3/ATvobWx/y3q///x/ATwoaXz+03s///+/ATwleY1811o+//w/AUtndZ1+4xp///v/AUsoeZ2832r///w8AUsmca0792r///5/ATtoeZ26+5s///2/' +
        'ATsohc3826s///29ATrohd3844t///1/ATpnqd49z/s///5/ATqola3775u///0/AUpppe2/52y///z/AUopqg3/42x/////AUnprf3/27z///5/AVotiq8/4/////9/AXlzpb//3/9///+/' +
        'ATaqdc12v5rr84tm',
        'ABH66p53Z6gQ3mWbAAH7At++PycUsUjNABH+L4IE+ifak4nyACDBQBMJ/iogTyw2AD+FTCNRFgslTz0OAC8XXCNVMcskY37KAD7icDOXQTuiY3+GAD8jeFOXQVwib3AHAD/lhHOVMouhc1AH' +
        'AFChjKTTHvyregK+AHDdjNeTPAEAqYYvAIDdjOlOiGJCwdizAIDeiOq6kKLD1lm0AJFgkSuymPQO/wuEALILnXxrjPSWDvwLALKIoXwnbLQUAtoMAKJFmRrfRDHLjlTDAIHDjMlZM57BfJOR' +
        'AHGCiKjXL128bCOaAGGBkKiXJyx1X/OUAGGClKhYIxvuW/PSAGGCmKhYHwtnM9PSAGHCnLiZIxuoSAUYAGHCoLiYIxupXBVaAGHCnLiYIyxybAUXAGGBmLiXJxxzYATWAGFAnLiWKxy0ZASV' +
        'AGFAoLiWJxy1Y/RTAGGBoKjVGy02R9QTAHIBoKkWFy22D9RTAHIBoKkVEy1zH7RTAHIBpMmVG264T+UXAIKAqOoWI475LDXZAIL/qOoWH241J/UWAHK/pNmUEy2yG5OMAHJ/oMnTE131M5MF' +
        'AHI/oMnSG242P2JBAHK/oMoTH442KzIBAIPAnNpVJ888+oHBAISAoOqVK+/A7iJBAJVCpQrYNCDG/cRKAJWDrSuaWGKLKaZNAJWDrRtXVGKKFVdNAJUBqQsVQDGEAOZNAIOAoPrQM+A+RAWO' +
        'AIK/nOpKJ685RAVLAIMAnNpLJ885JDZLAJOBnNpMJ885FFdcAJRBnOqLJ884CGgfAJUAoOrLJ+80+KjnAJXCpQvQVBB7CdtvAKXCqQxRTCA8HfxyAKZDrSzTTEC9Lhz2AKVDrQzQTB93Hjz3' +
        'AJTCqMxKQ72yzevxAIRAnIwEJ6vvkTopAISBjGuBJ4uvdNmoAJTBlFuBM5vtdTrqAJVCkFv/S72tEYssAJVDjFy5S++/HcorAJTD5C0zI+9ANzVYAHM/0+z0F+8JRyReAE8w1+u0oGQ/PnFm' +
        'AFphAApIaPM7PcBi',
        'hARjLKgXHZZGVbESbEQbEQbEScEbgGpmEloEkoEppFyoHvnFmmEgkEciGZgGagGXeFafGafGZgGZfGbgHZfGbfGdgFbfGggEiiEgiEbgGegFcgGdgFhhEgiEnjEnjEliEjiEghEegFigEigE' +
        'hgEifElgEkfEmfEkfEhdEecEgbEhcEkcEkbEiaEZXIOKLIAQ',
        'gFeiKejNejQejSeiUehWegYffZgeagcbhbbiZcjYcjXckWckVclUdlTdlSdlSdlRdlRdkRdkQdjQdjQdjQdjQdjQdjRdjRdiSdiTeiWfhYfhbgiehiiijljkpklrlnqloolqllrklsjltjlt' +
        'kltlmtmmsnmrpmqsmpumnxmlxmkyljxljwljvlitlirkhokhmkhkkhjjhhjhgjhfiheiidiicijahjZhjYgjZgiagiagiagiagiZgiZgiYfiXfiXfiXfiYfiZfiagiaghaghaggbghbghagi' +
        'ZgiYgjYfjYfjZgiagiagibgibgiaghaghZfiZfhZfhZfhafhafhcghcghdggdggdggcggbghbggbfgdggeggggghhghhghhgihgihgihghhgfhgehgchgbhgbggbggcggdggdggdggdggcgg' +
        'cggcggcgfdggdggeggfgfghfhhfhhfghfghfghgghfihfkifmieoieoienieniemiemiemiflifkhfjhfjhfjhfihfihfhhfghffgfegfegfegffgfggfhgfigfigfhgfhgfhgfigfigfigf' +
        'hgfggffffffehfekgelgelgelgekgejgejgekgelgemgemgemgelgekfekfekfekfdjfdifdgedfedeededdeddfddfddfddgddgddgddhddhddiddiddjddjddkddkddkddkdckccjccjcc' +
        'hccgbceaccacZZcXXcUWcRUcNScJPcEMcAJcAFc',
      ),
    ],
    [ // o
      register(127.0,
        'CJHNVZbkrzww340zzsrs4tpinv4//23y7/////95/4//JKCIUTYomy0z082yxvsn5zplov6/9413////////+//7JKDHRUXljuyvy4yvtqnivukceo0/970428////92/679JKDHQSXjjtwu' +
        'x2yutqmgqshbakw/66wxw58+//5y5660JKDHQRXijswux2xvtqnfnthcaju/67xxv279//7x43z1JJDHPRYijtwvx2xtsqnfqqfYblx/45uzu379+/6y634zJKDHPSZiisvwx1xusqlfvneW' +
        'en2/50v0x5+///z2315vKKCIPTaiisvwx0wtrqkdymdUgp4/6yvyx69//+u4124tLLCIQSaijsuyx0xtrqjd1ldVgq5/7yuww57//9x7002vLLCIPSaiksu0x1wsqpjcwmcTfo0/7wvy06//' +
        '//wz2x2yLKCIORaiksuzx1wrppiawjaTem198vxwx59///w0yvztOLBKSOeimuu0z0wsqnegpcTcjv+330xz5////w02x1s6QLBOSOiiowu11zvtrkbxkdWgq467x0x69///21+24w8/PLBL' +
        'SOchmutzz0wsqndipbTdjv/315uz5///+sz1z2v6OLCJRPahkst1x2xromefrcSZfq726zsy5///9uu4y2v2MLCHOSYhiqtzw0wsonfbtdVWcl24/xuv39///3r0y00xMLCHPRYhjrszx0wr' +
        'onfetbSXdn745vsx5///8vu1z143NLCHQRXgiqrzw0xromdhsaSWdo74y0r28///6ru0x000MKDGOUWfhoqwwzvrpmdfrdWTal565wrz3///4xp2z02wMKDGPTWfhorvwzvromderdUTZk47' +
        '4yrz3/+/3wnzzz2vMKDGOTWfgoqwvzuronfcrdVTZk464xs03/+83vnz0x1sMKDGPSXehoqvvzurpofcpeVTZj484yr43/892vm0200sNKDHQQafipryxyurqnehpaSVco97w3s8///5zpu0' +
        '0ywzNKDGQQbfjpsyxzvrspgdpcRVbl66z2r78//65uq1zzy0MJDGPRYfhopwvzuqqohZkdTVZj473xp43/882unz1yuvLJEFPQVfgoquu1vrqpkcegVUXfu+/try2///2ypuzwusLJEFPQVe' +
        'gopuu1uqqoiZhfUVYg08/uq12/982vny10ttNKDHQOcfjptyxzssspghpaRYer//wx04///50sz42vw3NJDGROZfiorywztssrhfqdRYdo89z/x6///89wv11xt3MKEEPSUegnptu0uqqoiY' +
        'hgVUYfz9+up33/872wpy11suLJFEPRTffoowtzvprojYhhVVYfz/+vq23/972vpy2zstMKEFQQXfhoqxwztrrpfeucQXco+9x5u4+//52ru0ztpzNKEFRPXfiorywztsrqfhwcQXco88x6v4' +
        '///52rv20uszMKFEPSSfgoovu0vqrojYjjWVZf0//wr55//82wry2ztsMKEEPSUfgnovvztqrpgZogTXaj492xp54/+71ssyyuovNKEFRQXfioqyxytsrqfi/dPZcn97w7w3+//63sw1xsqz' +
        'MKFEQSUfgnpwv1uqrpiZphVXai298sp53/+71utzywowMKEFQQWfinqxw0tsrqgg3ePZcn86xvv58//72vy3xrqzNKEEQRWfhnqwv0srrqgeyfQZbm67zus66//71sw0xpoyMKFEQSUfhnpw' +
        'u2urrpiawiUYaj195qo61//+5vu1yunyMJFEPSSfgnovt1upqoiYtkVYahz99rn22//93vtzvwnwMKEEQRUfhnpxvztqqpfgwfQbdn96xvt59//82vzzwrq6NJEFSPWfioqyxysqrpgkyeRa' +
        'ep94u2w79//63w1yyqw2MKFEQSSfhopvv2vqqpjZzmWXah17+rm22///6yuzwwowLJFEQRSegoovu3vqqokZvnWWah256qj3z///6zx1zyrxLJFEQSSehnpuv3uqqojZymXWck443rl31///' +
        '70x0xvmyLJEEQSTfinqvv1tqqogeuhTWdp92vxq55//+6x3x2ts3MKEERUTfinqvv4vrrpiezlWXdn74zxp44///942x1vq4LJFEQTSfinpuu4uppnjcymZVcm62zvm44///74wt0wpzLJFE' +
        'QSSfioptu3uppnkb0oZVcl510up23///93tw0wqwKJFFQQSeippuw3vppnmbtsZUbj505so128/+43svxvpuMJDGSRWgkoqvzxsormgl0dQXgz4/rmx17//4/3qvunx4MJDGSVUgjnpwx0tp' +
        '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',
        'nFUjHUgKVeMVbOWZPWYQWWRXURXSSXRSXPSYOTYOTYNTZNTZOUZOUZQUZRUZTUaVVaXVaZWbbWbcWbeWbfXbgXbgYchYcgYcgZcgZcfadeadcbdZbeYbeabefcenedvgdzhd3je6ke/ld/md' +
        '/mc/nc/md9md5le2ke0kfwjfsjfohgkhfihfhgehgfigfkgfmhgohgqhhpihohhlhhighfghgghighjhiihifhhdghcghcghdfhdfhefhdfhcghcghfghjhinhipiipiimhihhidgibfhagh' +
        'ZfhWfhTfhPegNfgNehOegQfgTfhWfhcfijgirhhujhujgqjglihfhibhiWghTghRghQghQgiSgiVghZhiehijhilijmijmjjkijfiiaiiVhhThhUghWghYhhahhdhhhiijijkjkijkeiibih' +
        'ZhhahhdiighjiijjikiijgjjfiieihdihbhgYigWhgVhfVhgWhgXhgahgehhjiinijpiipjiniiiihdihZhgVhfUhfThfThfSgfTgfUgfVffWgfVgfXfebgfffgighjghgggbgfXffXeeXfe' +
        'XeeWeeWeeVdeTdeQceNbfNcfRbfZbficgncgqdhqdhpchmcgibggafeaffZfhYfiYfkXfnXgqXhuXhwWhwVguUftUfsTfrTepSepRdoRcnQcnQcnPbmPbmOblNakMZkLZjLYjKYiJXiIXhHW' +
        'hGVhFVgEVgEUfDUeCTeBTdATcASbASaARZARYAR',
      ),
      register(252.4,
        'NCGVjtwsruquotr9xmy43/MCGVirvtps5slry5trw3x6LBIThowtoorqkpuws1x6w4KBMSinxsnmpoilt/owy1v4KCHTnoyqpoxpnmr5kv0uz6LBIUrp2rprvqpruwpz6wz2LBKUrn9qqqup' +
        'psyrvz2tzzLBKUqn5qorropr0rt22uy0LBKVpn8qonsnrt3t249tzyNBKQkl3pplnmmr6wx//w94MBNUnmzrlfniptts27234wNBNSnmxrldohpy1yz61w3vNAOSomxrleohr05z3/5z7rNB' +
        'LRllwqmgmfktvx13/0/zNBMRlmwqlbjekrs8237730OBLSjptqjdlioruxt44y74OBLRjosrihljkr0s177348OBMRjqsthijijqvsy///67QAORnnuqkdkgmzzrz/1/3yQAOPmnrqjcmgky' +
        'qnu74+71QBNOlorrkcmfjvqnt31//4QAPPmnqpidlfjurmu81///QAQOnnpriglfjtukv40///QAPOomprielgjwskv43//3QAQOompqhglfjxqlt5w9/0QBPNplpqickeh1nhr1x/8/QBOM' +
        'olorhckdhxofs0x/81QBPMolpqhdkehynhs2x/53PBQNnlopigkehroiu5w//1QBQMmloqifldissfy01598QBNLnkorhdmeh1ngr1y18/QBOLnkoqidmfh5ngszz0//PBPMnknqhgkeguoh' +
        'u1x+/7PBPMnjopiemegtoht407/+OBOMnionjcnefxnmr9x//5OBMMliomjcodevokw/43/+OBPNkholjfleftqmx/u/+xNBQNkhpkmgnegyrnz/v/5yNBONkhplldpfe3ony/7/80NBNNkh' +
        'plleofd9pk6/3/4zNBLMjhpljdpee5ql2//862OBPMliomkgofezqny/77/0NBRNkipkjplhisrq3/s+41PBOLkionieoef4rmu/2//8OBPMlioojgneg2qrz/3995OBSMkipllknfhvsr3/' +
        '12/yOBRMkipmlioghzrq3/78+1NBRNkiqlnloggvwm+/z52yNBQNkiqlmjogfxwn//x553OBRMjipmljofgvuo7/25+0OBQLjhomkiofesto3//860NBPMjhqllhpggyus5/114yNBTMhipn' +
        'jokfjzu1//2z60HBPOhloifqiijvpy5vyxr/GCSOjoojfqlnm2o27rsvr/HBOQnnpkktoni8mt/tl09+GCOQlnqkiumoi0ls7xt1w/ECQRllrlfrlojtou8wq5z/EDRVmjulhplojvqu/xky' +
        '2/EDRanjxkjplokyqr/siu//DDRbqjymponpmzrn/tju//DDSauixqppnoi3qn53uu5+EDZVphx2yptoeots/901//DDYUoi101zwobg3x8/0s4/',
        'AQNkrLO2Geit/RKt3xJay4APMjrMO1GZjv8PLozxFWtzAPLhpKMzDVot2HMrtu+TktAOOfoIO0CRjqw8Romh7QdiAPRdpJR3ESirw3W5jjAUejARRfvPV8Mar467d5n5PktGATTj2VaEWo5J' +
        'LWvI6UtEOrAUUl6ZlKdy/SUd7RFdzLVyAVWo/dvPi5KbbfLVEg2NazAWYpDh/Xq7WmxGXr0VGojDAUWo/f2Ul1NfoiUgq7LimEARSk4YsJZi7ORQCP2/ml+MARSj3XtIZg7OUWD+5JmkBLAS' +
        'Ul4bwNevCWahRtdVk3LfASUl4bwMewCXbkWsqZt1QmASUk5awMgzEZepdL5Yx1PlAUXn+e2So5Nmo0i0GRA7tFAWYqDj+Zv+Wvy6o5IMPH5UAXZuInHe1Adz87tBWbZfBcAZZwLoKh5Aj1+u' +
        'sFTxSkIgAZZwLoIj4/i09ppFNtE5mrAYYvKkFg14ev2cj5Gj8+03AXXuIgCdxvZouTax+c27RFAYXvJgDdyvapwTd0Ag8NpLAYYwJhFe0xcrzWi4Dk/aWOAZYxKjGf13fv3am9GmBQYWAaZz' +
        'NlJi59kz9krENsLVkgAaZzMlJi45jy7hpCLsIXfdAZZyMkIh41hw4fl/IpGVbZAaZyMjIi23hx4bk9JnGP5UAba0MlKl4Al2/RtFPsMUwIAba0NmLm6/n2AntGPvOW0oAaZ0MkKj44ly8ioC' +
        'KuLVYbAZYyHiGd0zhs0bg5BlEDZLAZYzFiHb00hs1ch4DjFChFAZZ0EjJc21it4el6GiHFpFAYZzDgGZztdnwTiyEhDIsAAXYx/cCTtjTcmCXe2I2nRlAYYyBeEWvsXhtHcr8W1mwGAZY0Ch' +
        'GZyxcn0IhxEafI4KAZZ1DiHb01fr4Hk1HbZ+5PAZa0EhHa0zep1KmyIh+yuTAXayDeEXvyWhrEgpBk6OhrAYY0DgFYwxcnvJixBj96gzAZZ2GjJd20lv3Ys6LLjGOtAYZ0EgGYwoakrMfpCR' +
        'OVw4AXYzCeDWslYhoNao6fPTt5AYY0EgFZuoaksOftBhXYyAAYY0DgFYunajsMgsHWYezAAYX0BeDWslZhqLdq/NTVx5AZY2DhGaxsfpyWk2F0XeAOAYZ2DiHcxwfr3Zp7L4fkJWAUZw+b9S' +
        'sfVZp2ZVEJDQihAOXo4Ms5Bcp/0wZY7MKcpkALXl0Fm2Aes83waW8MMfqpAKVju9dq0GMTXn52znppwzAKUir5ZluBMXYp75rsp2I4AKUir4Zju/MXYs85qvnyI7AKUgp1Wfs8HSUq2uoghm' +
        'F3AJTcnxOco3/HKirhQVbZ/oAITVkuHai0488UebQQWRDNAGTMaq/Ya1x01qVXVJTJFOAHSJSr4RW9tv3wOVb8KGFQAJMMUx7HIEr1J6SfhCQSHH',
        'IEHIDIICMIBRIJNKOIOQGRQETSEKWHeWKjVEkXFZYGdYJTaGOfJRkGclIdmIcmHlmEnnElmEmnEhnFenIhnFknEjoFboHenIhmFilFdkIbiHlgFofEffGefHYfFfgHthIajIciIlfEggHffH' +
        'ieHhgGbgHafHodK3VG3SJ3MH3IE3FE3CE3AE3AH1AIoAJbAH',
        'ANfANfANfANeANeANeAMeAMeAMeAMeAMeANeANeAOeAPeAQfARfCRfESfGTfIUfJUfKUfLVeMVeNVeOVeOWePWeQWeQWeRWeRXeRXeOYeLZfJZfKafOafVafcZfhZejZfjZfiZfiZfjZfkaf' +
        'jaffafbbfYbfYafZafZafaagbafbafZbfWbfScfPdfOefNffMgfLhfLifNifQjfTjfWjfZjfakfbkfblfblgclgclgblgblgblgclgelghlgklgllgmlgmlgllgllgklgklgjlgjlgjlgklg' +
        'llgllgklgilgglhelhdlhclhdlhelhflhglhflhelhflhglhilhklhklhimhhmhgmhemhbmhZmhZmiblhclhclhclhclhelhgkhhkhikhhkhgkhfkhfjhdjhbjhZjhYjhYihZihbihehhhhh' +
        'kghmghnggnggmfgkggighfggeghdghcfhcfhcfhcfhafhYfhXghXghaghcghdggghgkhgohgrhgqhgkigeihYihWihWihYihaigdhgghgiggkggkggkgghggeggcggbggdggefgefgdfgefg' +
        'gfgjfgkggiggfggdggchhbghZhhWghVghWghYghcggffgiegndgvcg7bg/Zg/Zg/Yg/Yf/Xf/Xf/Wf/Wf/Vf/Te/Se/Se/Re/Qe/Qe/Pd/Pd/Od/Od/Nc/Nc/Mc/Lc/Lb/Lb/Kb/Kb/Ja/Ia' +
        '+Ia8Ha5Ha2Ga0FawEatEapDamCZiBZfAZcAZaAZ',
      ),
      register(345.0,
        'AMPjlurko3tz///vBJOiiroeixvzw/52BHNkhqnehukkw841BGOqnuokq3pv//07CFNuqwrrnwrs7/6/CFNyxwxyvyvy//+/BHMyvsns7otr///8CGL0sngntomx6/+8CFKuomfnpnkl52xx' +
        'CGJqokgkpnnn20s2CGJnnihksmin0zu0CFKmlihkooho4yowDELmkihijpgu/zqtCFLlkhfjqngu4xqyCGLklgefuofu63uyCFMklhddtnex94s1CFNlmhbbsne292pwCGMnniegqui281sx' +
        'CFOqskebxrg891q2CFOqskdaysf/+2ryCFNrslgevug881puCFNtunievvg//6rsCFOuvmgdvve//9ttCFNuwnlmtzi//3xtCFOtwnmxs4i//6xsCFOxyonrw2k//60vCFOuxmjntzh//4sr' +
        'CFPvyonrv1i9/70uCFQuynlmuzg+/7vqCFQuxmkmuyh+/1suCFQz0oonwzg+/3uuCFQwxnprv1j/+3uuCFQvynprt2l//2vwCFQvxnnnuzi991tsCFQswmopr1i++3txCFQuxnpmv0f6/ztv' +
        'CFQwxopmyzg5/zuwCFRxyotoz0j893zyCFQvyotpy3j481uwCFQwzpwpv3l683w0CFPuxownr1i543uzCFPtwntlpzi752vxCEPswnsmp0i533txCFPuxmrmpzh951rwCFOrvklqnwe7/0op' +
        'CFOsvloonwe/91suCFOswlpnnzf/81sxCFPpuknpnzg9/3prCEPqtklkpxg771qrCEPrslkhuwj882srCEOqslrinzi/51uyDEOrslpemxi94zsvCEPrrkkgsxk862qtCEPqqllfpxl340rz' +
        'CEQqplnenzl15yryCEQspmocnzkz7zu2CEPromocmzjy8yv1CEOupmpbmynx/ys7CEOwroqcowk3+1s0CFOwtqudqug//6v2CFOxtt2hwvh8//17CFO2u/tp83v7//7/BHQw283z//62////' +
        'CFYox24vr849/91z',
        'A7bZmw8oHWwoziPRA7eao1+pFLH6yCOFA7ico2+rGFF70/O6A8lep29YAFA76zOAA8nlt/AW+VHBCjUHA7pw2NUc9kQbCwPlA7q1GYivjv0bNwLoA8rgUgo4k7/LMn6sA8thapuAsLGLYt7s' +
        'A8uifz5N3Ybdz/HEA9vji2/TAhlg2HQQA9wkk5FZGorj+PaZA9xkm7KfKvvlMXjhA/xln8NhM00qPbonAAylp9OiP34uOetuACymr+PjS77zWn11ACznsAQjR884ds45ACyotAQiN652Vkzw' +
        'ADzpxDShR978iy35AE0q0GViV/+Dm19AAE0r1GVjT89Eiy81AE1r2GWkT66Ggw60AE1q3HXlT66Njt4yAD0pzDUkMz1lFevpACzpwBSkKuxnCcqkADznwBSjMuyqEerkADzoyDTjNy1pIjvo' +
        'AE0q0FViP04qJnyqAE0s1GXhS37xNsztAF1t1HXhT596Qu0wAF1v1IYhV5/3Pv10AF1v0IXdT4+0OsyyAE0tzGVaQ17yKottAE0uzGVZQ16xLqtuAEzuyFTWP05yJptuAE0w1GUaT5+7Puxy' +
        'AF1x3HVcV6/+TwyyAE0w1GSaR283PsstAEzuzEPXPy4yLnnrADyuxDORNv2vIklmADytvCQOMt1sHhjjACystBQOMt1qGgjlACyrsAQONt1qGfjpACyqtBSROy3xIipyACyquBTXQ359Npy7' +
        'ACyqtAQUOz27Lmv3ACypt/PUNy06Lkt1ACzpvARbP22AVqx6AD0qxBTiQ63Ebw0/AD0pyCUhQ62FZw1AACzot+QYKvw5Ogt2ABymr7MUHrr1IZmtABykt9QXIxu4Rdr1ABzkt9RXJyw1Vfuz' +
        'AAyjr7QUIwwwUdtvA/xip5MSFsusQYmqA/wgo3KQCospLTckA+wfl1GO+gmmENPZA9vcizDL7cckAKKSA+vYezCI5dZW+JNRA/wVZy5G4dYJ6HPPA/vUUwqCzbVN6BNDA9seMHk8iZJe++Fy' +
        'A9kQaUhAivCnI5+4',
        'IAKIAEIAJIBHIJJSQHZSHaUHYWHcYIcaIXaGUaEcbIhdFmfEohEhfGvjFxiHriErjEriFghGcgIegHihFiiFljEmjEojEijFhiFijEdhHmjEnkEhiGhiFchHZfGZfGXeFZfGdgIafGbfHegH' +
        'hgFlhEafHWdEheFeeGddHZcGXbFVaEXZGcXHfXGbTKPGNIAR',
        'AAZAAaABaACbADbAEcAFcAGdAHdAIdAKeALeAMeAOeBPfEQfHRfKSfMTfPUfSVfUVfWWfYWfZXfZXfaYfaYgaYgZYgZZhYZhYZhZaibbicbicbidbiecidciccibcibciZciXciUciSciTci' +
        'UciWdiYdiadicdiddhedhfehhehifhjfhkfhmghnghoghohhohhmhhjghhgghggkggphhthhvihwihwihxihxihxihvihsihrihrihrihqihrihtihvihvihrihnhgjhghhgghffggdgfcgf' +
        'cgfcgfcgfdgfegfegfeggfggihgjhgjhgihgihfihgjhgkigkigkigkigkifmifnignigoigoigoignifkifiifgifgifgifhifiifjifkifiifgifehfdhfdhffhfjiflifmigmigmignjg' +
        'njgniglifjifhifghffhffhfhhfihfghfehfchfcgfcgfbgfZgfYgfZffZffZfgYffXfgWfgXfgYfgZfgafgZfgZggcggeggdggaggYggZggaggafgZggaggbggcggcggdggeggfggggghgg' +
        'hhghhghhgjhglhhjhhghgdggafgYfgWehWehWehYehcehffhhfgifghfggfgefgefgeegeegdegdegbegadgZdgYdgYdgXdhXchWchWchWcgVcgWcgWbhXbhXbhYbhabhbagcageageagfZg' +
        'fZgfYfeYfdXfbWfZVeWTeTSePQdJNdEKcAHcAEb',
      ),
    ],
    [ // u
      register(127.8,
        'FHDWXXiw428////312ukttqvz127///+////////9/75IHCYYWmtv1658+/561wruwsz237///+////////////5IGCWYVisrz528883zyqixktz027///5//////////923HGDVYZjsrz52' +
        '7+93yvpitlw147+///6/////////+737GFETWZksry116764zvmqsn213+///7//////////////GFESVXksqwx044140thsopy017///+////////+/62+/HFDRWXmsqxy144z0yoevnqy1' +
        '39///////////////3//IFDRWVmrryy043yyvngtksy15///8////////++605//JEDSWVnrryy152yyvoiultxz5///7///////9+93y8+/JFDQWTmprvy332xvtqhqqhotw3///8//////' +
        '///+94z9JFDRYVgnxw24436xzusivoprx06//+46/////////80wIEEPVUiorvw/3+1yvwmlviqw17////////////7/7zx0KEDQUTkqqww936xwvnitkmwv1///8/////////87317/LEDR' +
        'UTmpsxw/37xytpjtgntu2//9/5/////////85z//JFDOUTknqtv524ywttiqrjpvw4///+//////////990/JFDPUTinruv525zvutjmtgqux3///1///////////4u9JFDPXQfluv13772x' +
        'vumhujosvz4///3////////8930sJEEPWSgltwz3461vuuljthsvy3///7////////////34KFDOUTkosvx632wsrmcuminruz//70////+7//8/5137LFDOVTkmuxz744yttpcoojpuv2//' +
        '93///////////327KFDNTSklruw333xstncolhoquz//+x//////////+2v8KFDOUSkmsuw125yrsofjogrruz//91///////////614KEDNTSlmrtv144xrsmdllhqru0//+2////////+/' +
        '/4z6LEDNURpmqtw363xrtkb3gnqrx4///7//////////6x5/LEDMUSomrtw253wrsmbyimotx4//+7///////////05/LEDMTTomsuy373wsslauhmpsx4//+3////////9/6z2/LEEMURrm' +
        'ptw028ywtobsisqz07////////////7/3xx/LEEMURulqsxxz9xvtnbsisryx4///6//////7/+//108KEEMTRqkpswx17xttlZpgpqxx2///9//////8////zy/KEEMURskprwxz7wutmbn' +
        'inqvw1///4////////++7xy7LEEMURvlqsyz35xttlcxhrsx05//72/////////62w39MEEMUQ1mqsw115xstkdygsrvy3//05/////////84w19LEELUR0motw1y9wutlawftrwx3//////' +
        '////////957/LEELTSylprwyz6wttlareqpvw1//83//////////7yz9LEEMTSrlqsxz35ysukbpgnrtw0//7z//////////91z9LEELTTslorvy14xrukclfmquuz///1///////////038' +
        'LEELTS6mqsw022xrujcsersux3/7x4///////////26/MDEMUR3lprv014xstkdudwrww3//0///////+///+/+/MEELTS0lorv012xstkcsdtruv2/8x6//////+////62/LEELTStlnruz' +
        'z5vtulaocqquux///4//////8///9+1/LDELTSxloruz02wrsjdqdsquu0/608//////6///674/MDEMUQ3lqsv011wqriesdtruu3/5y///////5///5+2/LEELTStkoruyz4wstkaobqov' +
        'tx//////////7///6/z/LEELTTvlprvy11wrsicpcrqut1/529/////+9///785/MDEMTRzkqruz10wqrhcpdqqst1/428//////7////69/MDENUQ0lqrv04zxpsfdsforqu6/43//////7' +
        '7//896//MDEMTRvkrsw04zxpsgdoeosrt4/4z8/////94/////+/LEELTTrkqswy21wqrialdnqsty/770/////9////684/LEELSUpkqrwy31vpshYkcnqsty/78y/////7/4///51/LEEL' +
        'SWplrrw030vprhZkcostu0/8/2//////499/2///LEEMSXplrrw12zupqhbleosst2/645//////5///////MEENSVqlsrv13yvppgdneotqt7/7x///////5///+///LEEMSWklqrv020vr' +
        'rjanestwv2///5//////+4//+///KEENVNgmtsy0412ttoelolrxvx8/468///////0//8//IDFNQYknpsu2zztsnfhlgputw//17//////60168+/9/LCGUQepqqyx51zsqkjljruv1/86/' +
        '24///84u47/7+///KCFUQcpsrzx520sqljmjsvv0//8/27////8w38/9////JCFVSansszy545vspjpjsxy1///+/6/////y48//////JDFUVYksty0445xusjqqr0zy9////5/////5y7//' +
        '////IDFUXXktuy065+zuuhqvox0z+////3//////0///////HEFTXaiuv114392sqirtkwz08////5/////+587/////GFETXchvv0247+3vtosuowz39////9//////////////FFETYjhr' +
        'vz19790vsotuusw07///////////99//////FFEUangr1438+/0xtmsywox05///////////////////',
        'Ao4Gm7RsIqMmHjOwHkCVhse4PpAWqktTvOrHyKmUkGd0An0Il6LuJpLiCjKm7Y1FMPOmAWuFeXozS1n8RyTm9fyAAmzKl7JvNqNkEmKl6WzAKNNmAWuF9ap6c5pCW8YtEh2FAlxLl5KuNpLj' +
        'FqKj6Uw8GFNl+VsF9Wm+fIrBb7VsGg0DAkxMl4NvOrNlIuOi8Yv3D6QqAWrr8Xl/mWuHkKiwqmy7AkyNn7Q0QvRpN1VpEhz3F8WyIez6EbvX6e6SvSqAl28rAlzOp8U3SyTtR5YtHky5ABa0' +
        'Mi5CJe6fGg/b9eyBg0AwAlxMq7V2RxSsQ4VsFhs21/YwHfF4HV3XGc7c5bxDbvDnAlxNr8U2SzSrQ3VuFekstpHhzCKtAMjU9SuRp8k0MizWAo0TtHX+Z8c0ZAjBd/VHpf7Xs51S8DsfdLlA' +
        'h7a1Ko0bAp1YwSYHgEmIdJrOoHe8AWKp/ezIC83dVdk2b0a1QnBcAq0ZzSbJlIrLlRxPsKfu6COpBZtCPr6ZPeiuY3d4Wk+SAr0Y1OfLnJsHpUzOtKapx7OpBUmiTFKOPbwWxTtPjpEKAq0Y' +
        '1MdKlIpJmSvLpDSgmhKYz/nhXG1JhXdJjaFjPPY7Ar3b1SeNqOvUra3Z0Wx2dIf9Vu/eaGu1rFG10j8h4Nj5As4d2VfQuRzVwd+e6b1+RNk+YyHWdJbD2IGB6Y+a4TsKAs4c2WeQwS0Uxa+f' +
        '6b3FXZiAYyJXkLWKCtPkhU5Y3XwNAr3c2VdQvR0Syb/f7e5BTVkBZzFS2Hka7p+j4e4b6enQAt5d3XfTxU2X1jFlDn9ASVuLi7NX2MlP7j6d2i5kBnpeAu6e4YgUzX3a1lGoEp/ETXxQlAXl' +
        '1WdQjmzMo7w3/wJcAu7e6WhT0X5b2lGpFrAJVZ0SpFZo2aaQkur3k3p1lzNbAu7f7VhT2Y7d5nIqGsCNXc1UrIbs3faTvwxylxoxj1OfAu7e7WiT2Z8f7pJqHsAMTb2UrGZq2ccZ5z2zrys5' +
        'q7QiAv6d6XjU2Y8g8qJqIs7LOZ0SoBTl5MoeDv6xv4p/n7PnAv6d6XjU1Y7e8pJpIr7DOWzRn/Ph5GncAt30s0k0jyKiAv7e7YkV4Z9fApKqKs/EPX0SoAOj1MocBv24rxd0dxChAw8g+aqY' +
        '+dEiQwXxV2MNgiFj9VvlUQ4+HgInAfFlLm3YAw8g+apY/eFiQxZ0X4OPinHm9XpsaQ6IJfLkEcGeIVxAAw8h/anY/eFiQwZzW3NQjnHl+WoucUBMOfOkGeHXGTxBAw9h/anZAfHjRya0Y4NS' +
        'inHl+WpveeJJXlRlFcGgFc2KAw8g/bnZ/gGkRzZ0Y3JRdlGj9TitfTHPckRjDa/f/bzOAx8f+bpY/fHkP0Z0Y2HSbkGj9SiueOEHbeNiGc/e+ZxOAw9g/bsYAgIjQ3Z2X4LSenHl+WmyfWDE' +
        'XtQtIlFkDcyNAx9h/amZAhJjR1a3Z5NShnJmBYo2pcKVUtXxOmFgDb0MAx9h/alaAhIlR1a2Z5NUinKlBYr3udNpZwd0UmEeBb1NAx9hAalaAhImR2b3b6OVinKmCYr3pdMddxgyVdQiIf7O' +
        'Ax8g/blaBhInR3c3c6LTcoKnBWm2lXPdftdsTjSqOi9QAx8f/bmaAhInS2b1b4IQYnHn/UezhRMFbpYqOmPuOi5MAx8f/apaAhImS3b2b4JRanHnBWkzhTM+ZgZlQsPoMa5KAx9gAasaBjKn' +
        'S5d5d7OWgqLrFcs6meO2bGjIZrY3YlEMAx9gBasbBjKpT5e5f8MYesNtHcr5kgUqc4k+bvc8bjIOAx8gAbraAiJoS3d3d6KVbrLrEYn1bdQuY2d+W3V6TfBTAx8gAaqaAhImS2c3c5LVfpKq' +
        'DZo2deOlR4dCV7S7Rf/lAx8gAama/gHnR2b2c4JVcpJoCXi1ggRmR1e5YxV1TdBPAx8f/ZjZ+fGnP1Z0a2ETXnFl+SewcgOnT2d2ZsVvQeCOAx7d+YiY9dDlKxVwVy+PNjAf3LYoIcBmK0Ry' +
        'GnMuEioNAx7d9XgX8cBiIuSuSw9NMg9d0JVoKU7lHwKvBkCs2khIAx7f+XhY9eCiKuTwUzCSVjAg5Pkw2a+mIyT5Fp4t3kkPAx8g/UhZ9fDjKwUyV1EVYmCj8Rm2yeEpKzX7PsK4HwlQAx8f' +
        '+VhZ8eBjHwTyU0CVUmBi6QzxRaAoLxV4RrM6S1m2Aw7e9WgY5c/iEuQwRw9RMi9e1K+oJS6hHvRxNoGwFJt1Aw6d8VgX3a+hDsPuPt6MHe5avFIhARydDtMtFf8e2bshAw6e9ShX3Z9fBqOt' +
        'Mt8NPb2YuEUj8VnU8iOtEfve8YtfAu4d8QhV0W5a7kGpDm+KZVvMsBV+0dhD5ThyfgqM4N1TAq1a5NfUxSzT0d6e/XlyuIg9S7T/x1e5DFhsfq0r9f9TAhqJdgIf5W0SxVtAWbokuDZuOjMC' +
        '+/c/yCclwOu+VpDeAfnBcmDk9Z1TwTrAYftitDZmDiKf9+bEw9YhwJr/VoGnAhqDhqEpDe7X2ZzJhs+F8Uo6LBGzHf5Jtk7Vdx/2LYpTAjsElvGtIhAd8f7Qp3HNGczEUMi8el9hBqCXk5Q3' +
        'EYzRAmvGm0IvLlCgAj/VtAOZSi7OeXrQk5GpL1Nl5He2r/FTAowGl4IuMlCeCd+WrEPaXj7RhcwAn/Kq/GPn7KixrvKPAowFk8HqKkAc/Y6UoENYci4Nfyv6rEEW8ERr9JjxbuKOAoxFkBGn' +
        'Hj/b+Y3Sn/LWdh0IZ4h3Qb6Y6EQv2GhwPp7TAoyEjKHnFiBaBZ2Qn/IWdfxGXrcaRlAd8FSdxGdfJo8S',
        'HApHQZHRJHSNTPPjPLwRM3UK3WFdbOHiGViQ3iJ3kMdfFUhJHiFLjMkgFcgIbgETfFbfFphEkgEigFghFcgFagEafEkhEmiFfhGfgFegGcfEmhGnhGkhEbgEifEnhFdfFjfEogGuhEqfEedH' +
        'bbEfaFkZEqYEXVMHTGmKT3HI3EI3DJ3BJzAKpALjAJiAIkAI',
        'ANcAPcARcAScATcAUcAVcAWcAWcAWcAWcAWcCWcFVcKWbOWbSWbXWbbWbfWbjWcmWcqWctWdwXdyXd1Yd3Ye5Ye6Ze8Ze8Ze9ae6aeybepdeddeQeeGfeAgdAhdAicAjdIjdVidihethf0hf' +
        '5if+if/jf/jf5jfvjfmiffhfdgfdgfcgfZgfUgfNhfGgeBheAheAieAieDieKieVhedgfiggkgglhgkhghhhcggYggYggaggbggZggWggTggTfgUffWfgYffafgeggjggmggohgohgnhglhg' +
        'kggjhgiggihghgghhghhggggfhgfhgehgdhgcggaggZggZggZggZggYggZggaggcggegghggkhgmhgnhgnhglhgjhghhgghgehhdhgchgdhgeggfhgfhhfhgdggbggaggaggbggdgggggjgg' +
        'mhgohgphgohgnhgmhhlhglhgkhhihgfhhcghbggaghcggfggiggkggnggnhgngglghiggfghdghdfhffhhggjfgkgglggmghoggrggthguhgthgshgrggqggpggofglfgifgeehbehZdhZdi' +
        'bdhcdhdchechfchfchgbhhbhjbgmbgnbgpbgqbgpbgmagfagWZgNYhFYhAXgAXgBXfJWfVUfmSf4Rf/Qf/Pe/Pd/Pd/Od/Od/Od/Nd/Nd/Nd/Nc/Mc/Mc+Lc7Lc5Kc3Kc1JcyIcwHbuGbrFb' +
        'pFbnEblDbkCajBajBaiAaiAaiAajAajAajAajAa',
      ),
      register(256.8,
        'ATlu4/9/4yx//9////////AOSvv3+56yj9//92//+///BKMmt1114op1///4///4//BKIiqyyytknsz/927//+//BLKir1yzsrvw0//54//+//BMJjpzwytlqqz//19/////BLKhn0xzulrn' +
        'v//46/////BLNhnyzxsisms9/99/////BKNllwywshplp6/14///9/BMHkpy2umWqv0/3w///7//BLLltuusjdhn9/v5/7t4/4BKJkotvtlZamz+sz/8z2/7BKKnoqtulacly/s0/9x5/9BK' +
        'JqopvumZcny8tx//z2//BLMqtmurkfdn7/s7//u8/2BLNtrmwrigen+/t4/+s6/1BKKnnnuslcdky/qy/5t5/8BKKlnourkcgk17r0/5s9/6BKOl8mrofeek/1pz96o5/1BLPkxmrmfdfk/z' +
        'o099t/82BKOjxnsmedek6zn076p2/zBJMitotoecfh/ypz+5m0/1BILjuosqgZgh30sz/3oz84BHKhoqtpfZeh1zwz/4r083BIOhqqvngaek8yqz81r070BHLgppsofYeh1yu0/2s130BIPf' +
        'mptngYdi1xry6zu22yCGLfpqsogWdfvzyz/1u11xCGKgqptpfWbeuz0y/1v11xBJTfkrtlgYdm7xo4/3w63xBJQflqsngYdk6zr29zu43zBHLepprpgWdfv1509yt2zvBIOenrsngWciz1t1' +
        '8yt22wBINemprogVdhz1wz8ys10uBHMenpqogVdgz4xz/yt10vBIPemrsnhXck30t48xs03wBJQekrtngYdk71s3+yr04yBJPemrsngZdl60s2/yqz3zBINdnoqnfYci02u27xs0ywBIOdlq' +
        'qnfZdj10r47xrzwwBIQelprohaci11r29vqwvuBIRdkprohabj2ys1/wrxwvBHPdkqrogZbgyyv38vsxvsBHQdkpqngZahzyr18vsyvtBHRckprnhbbh0xp1/wrzvvBHQdlpqngbbh0ys2/w' +
        'szvuBGQdlprpgabh01w5/wtwxwBHRdlprohdci3yu1/vrywxBHRcjprnhdcj4yt3/vsyxwBHSdkqsnhebj3ys2/vtzywBHQdlqtoheci10w5/wsv0xBHTdkrtniecj4ys3/vs10yBGTdkptp' +
        'kdbj2129/ztwz0BKWgksupjben92v/71uy01AMZjmvytkdlv/+////+///ASfu1+242mp0//y//44/99ATfz4/01ulo2//0//84++/ASc0/71ytno2//2//+46//ASZy425xwpqz/+///9/7' +
        '//AQTqy0/yyxiy+5///9+///ANUmwu//8jbt9//9///8//AKUizv50vgwt8//8/8556+AMZl403/24ts9//3///6//ANZev8///w/v///////56/',
        'APe8NscKp74ZoEmz69COv+AMd7LrWKm33gqDl2nwBsv4AJd6IqOsL0wwN9L9ox8rzlAKg7JuPyOV40QtEnq99kzpAJh7HrKxLS0rKp+Kf7rywiAHg4DlCmBKpf3If/DfpyOpAFf1/e9d4HlY' +
        't/X65LEYBrACd07X1St/WPdvJnj4+Ly0ACa07ZzRu6TMao9odyGOu1AGa3EoMj86lMhWB8YsISmSAIY/N0Z0P9uBGcSaIoHLmQAIW/Q0XzN+s9ElOV4iA9bFAHV8OxVvJ7l3+hIOuZyzP6AG' +
        'V8MvUsF6hz8hFMpXtvNoAFS/EsPq9sWkyq1Eh6VeEdAFS7FtQr+sWlzo3Bj+WdEeAGT7MxVtF2dv4qDIqPnlHtAGT7NxVvH1eu1vDIuNklIuAFR8PuTxGxeqwxAJtIdjIqAFQ8XtSxGvcocx' +
        '/JsKZkIpAFQ8YvU0K1ive4HPzTjsYxAGP+ZyX5O/o3zBQZ/by7gBAHP9ZzY6PEr6ADTZDd19gEAHQ+c2b8SJuAEJYfGm7IsNAHO9e1a7QGr79EXcGjzBnIAGN9d0Z6NFp47AWZFgxAiCAGN8' +
        'd0Y6MFo37/WZCev/i9AGN9c0Z5MIp5AAWZEgyCk+AHN9d0Z6NIp6BBSYDfyDl+AHM9g1Z7NDp37BRW+ZtDi6AGL8fyW4KBny48OU7Wp9byAGL9ewW3IEm079OW/ar/b1AGL9fwW4JDnz59NV' +
        '+ZrAayAGJ8evV2IDmy47MT9Zq+YwAGJ9fwW3JFp179OXBduBd2AGI9gxX3KDq02+PWAcuBczAGJ8gxV2JAoxx8NR8Xq8XtAGK7fvV1H/luv5KP6Tn4ToAGJ8fvW2HBmv05LS9Xq7UpAGJ7ev' +
        'X2IBmw25LV7Yq+UnAGK7dxX2IBmw26LW5Xo/UlAGL7fza6LFq14AUeAewHetAGL8fya6LGr26BXfChzHgxAHL8g0b8MHs47CZiFk2Kk1AHL8gzb7MGs46BYiEj1Jj0AHL8fya6MFr36BYhCi' +
        '0Gi1AHK7fyZ5LFr36BZhCh1Ei3AHL7gza7MGr45CbjEi3Gj5AHL8g0c7OGs55EblGk4Ik8AHM8g0d7OFs63EamFl4Ik9AHM8g0b5MDr42DYjCi2Eh5AHM8g1d7PFt61FakKl5Jm8AHL9g2d7' +
        'QFu83HblOm6Oo/AIN+h5h8WEv9wJcoap+VvIAIP/g6i7YBw+qNg2Xk8TxQAGO8b2FHcK5EwRk2WguDZhAEN4SSAOkN5EvTcwKajvSdACKwHL7FeHy6rSUr5IWj5EA+HYsE06V+rfmEUuNZi3' +
        '/DA6GPk3up4F24SrysUks3AGA5ILdvyjFL1hgleZTnsGDNA7HLcy3GRU0jzgYZZpsAETA9EKRxoIkV3o2jgSfup8HmA8/yDskHtA46PfmQ+oPSby',
        '6AegLcKLTKKIKRFKTGKSGKQFKOFKaJXVEQWFQXFOaGZbEccETbEXcEidEkfEheEcdFZeEXeEgfFdeGggGZfEYfEphFkhEegHkhEghGegHlhEmiEnjEihFlhEmiEmhEihEjhEliEkiEhhFliE' +
        'lhEnhEjhFmgEidF1hE6iE6hE6hE6gF4dFsWIdHKMAJKAKMAM',
        '/HY8KZzLZqNahPaZQbSRbKRcCScASdATdATdATdAUdAUdAVeAVeAWeAWdAXdAXdAXdAXdAXcAXcAXcAWcAWbAWbAVbAVbAVbAVbAVcAWfAZhAbhAchKcgTafXafWZfSZgQZhQaiSahTahSah' +
        'QbhObiMbiMciOciRdhWdgadfadeZdeZdecdeceeZdeVdfTdgUdgWdgWegWegXegbeffeeheejedkfdlgdlgdlgdkgdjfeifeifegefeefcegdegdegcfgafhZfhYfiYfiXfiXfiZficfiffh' +
        'gggfggcfhcfidfigfiighighhghfghdgibgjZgkZgkZgkZglYglZgkegjlghqhgqifoifmiflhgjhghhhfhiegjghjihikhikhhlhhkhhihighifgjfgjegjegjfgjhhijhimhhnhgnifnif' +
        'nigoigoigoigoiglihjihihiihijhikhhlhhmhgohgqigqifniglhglhhmhgnhgnhgmhgkhgjhhihhihijhhkhhlhhlhhmhgmhgmigliglhgligmiglhgjhgihgihhkhhlhglhgligkiglhg' +
        'lhglhflhflhfnhfphfpifnifkhfiggkgfngfngflgfjgfiffjfflefrfexgd1gd4hc5ib7ia9iZ/iY/iX/iX/hX/hX/hX/hX/hW/hW/hX/gX/gW/gW+fX7eX5eX2dXzcXwbXtZYpYYlWYiUY' +
        'eSZZQZVOZRMZNKZKJZIHYIGYIEYJDYKCXLBXMAX',
      ),
      register(344.6,
        'AUer5vu////9////ARenxru92/44////AQdnwrs+y/1x///+APervquyx9z0///9AOgqzqwyz/z4///8AOfq3pyt5/x///+8ANhryowr2/x////7ANgtwqxs0/z6///6AOgp1qwvy/z2///3' +
        'ANjrzq638/+/////ANkryt86////////AOkqvr+8////////AOjqyq////2/////ANjrxr/87/2/////APkqzq8///z///+/AOkqym5///w/////AOjryk4///t/////ANkpxj1///r/////' +
        'AOkp0k2+//u///+/AOjqzl0///u///+/AOjpxm1/9/u/////AOipxn4///z/////APkqvp199/2/////APjqytx/+/0/////AQmqyrv///2/////AQkpxqt///5/////AQlouot///0/////' +
        'AQlntnt///2/////AQmpslu///z/////AQoqvmv///1/////AQnqvlu///0/////AQmosju///0/////ARnormv///1/////ARmpslv/9/4/////AQlppix6//1/////APltpiy/8/2/////' +
        'APlophx6//0/////APmpnhx78/z/////APlqohy25/1/////APkpoiy9+71/////AOkpoix9//0/////AOloniw5//z/////ANlpoiu7//1/////ANjpnhu9/+z/////ANkpnju8//1/////' +
        'ANktqjw49/z///+/ANkppjv7/95/////ANlqoiu7/83/////ANjroiu///0/////AMiqnjv++/1/////AMkrnjw/98z/////AMjqpkw//9z/////ANkppmy9/8z/////AMlrpoz/3/0/////' +
        'ANmsrp3+/95/////ANnruv9/+/+/////ANmosy//4///////ANlqt5/9//8/////ANko1/798/7/////ANmqy95/6/5/////AOmtv72/+/7/////AOop13//////////AOptw3859///////' +
        'ARow5805///9///9',
        'A/xag2pnbzD292RlAAxbo9sqa2H0mnUgACzdqCysb7P5e3VZAD1etF2vc/U+n+VZAE2ftF5qcFV/pCWYAE2gtG6mdHWE0HXcAE1hvH8mgKYG4IchAE2iyI8rhOcG6KilAF2l2I6uhReG5Hhl' +
        'AE1t9M/ipThI7pjmAE2xEVPg4ad5p0hpAE3zIbUg4rK3zCbcAE5yJeafQ/Jzs9WZAE5xGfcfS3J0q+UUAF6xJhgeS5K5o9hfAG8yOljZW/RFt6ihAH9yPnlcVLVMv4nkAH+zRnl9TOZTnOH6' +
        'AI/zSnm8QMaXpBE9AI/zRmm9HKZPkw/8AIBzSmn7KJaPrr+6AIBySmt3JLcRvi94AHAzQkxxMMZLuL96AGC2QmzyVUXGlm/rAGE4Tq01WeZKpxPmAGG5WsznYZdXvqDTAGG5WsynTSdYju91' +
        'AHH7Wsz7RWhfU0+9AIJ7Zw4NUenje4UDAJK7c16YnXrjm6a/AJM8c28X+nrj15TBAIL8Zy6H4joXh0HLAHL8Xw5DvGlZk0GDAHM8Xv5GqUjfbyK9AHL8Xu4EhYhidrFCAGK8Ys3EjWgijn9C' +
        'AGL8Zs3FmVhlsoD6AHM9cv5QrXjg/sL5AJM+ey8S2cnACoYDAIL+ew6PrYkD4n6AAIL9dw5LsSiaotACAIL9cx6MRVhYTyBJAJM/ez7RBYki23IHAJM/fz7T2clfq0KCAJM/dy6QuTimhsG+' +
        'AJN+fz7PuXipYzM8AJN/ez7MmUhsW1Q8AJNAd07NmUhqs3MBAJN9d08UvTiht4GCAJN9e07PuQggryFCAIL9cy4JnFcnop8BAIM8bx3KnKeclg37AIN7bx4SmbiWVg5zAHN5Yw2VkXfWlm4p' +
        'AHM4Xw1pkMbZ1X3mAHL2XxMhmAPV0mxkAHK1WxTaj10R1xwjAGI2WzKZg9yX1wwhAGH1Y0BXd+pVow7bAFGza36TYajZmx+VAECwby0MU+irCzB3AD/uZQrlJyjrIhopAD9ubJgtCl8fGjnl' +
        'AGFtdH32ChzbAxdf',
        'KALKAFKAEKAEKCFKHEKJEKIFKHEKREOWETXEVZEVYEbbEecFmfEngEmgEmgEjhEliEefFffFhhEggFghFggFkiEliEmjEijEgiFhiEgiFehFcgEihEpkEjiEkiEjhEoiEniEjgEkgElgElgE' +
        'lgElfEheFgdFkdEdaFgbFeZFdYEbXEZWEYUEVREQKFKAKKAQ',
        'AAeABeACeADeAFeAGeAGeAHeAIeAJeAJeAJfAKfALfALfAMfAMfANfAOfAOfAPfAPfAPfAQfAQfAQfAQfAQfAQfAQfAQfAPfAPfAPfARgATgDVfFWgHXgLYgPZgRZgSagTagTagUagWbgWbg' +
        'WbgVbgUbgUbgVbgYbgbcgdcgccgacgacgcdgedggegiegkfgmfgnggoggoghoghnghnghnghmgglggkgglggmggnghmggkggkhglhgnhgnhglhgjhghggfggfggfggfggfggffgggghggigg' +
        'hgggggfggggfhgghgghgghhfhgghggggfggfggfhgghggjhflhfnignigmiglignigoigoignigmigligjigjifiifhhgghghhfhhfhhghhghhghhfghfghgghgghgfhgehgehgehgehgdgg' +
        'dggdggdggfggihgmigoigqigpigoigmigligjigjigjhgkhgkhgkhgkhgjhgjhglhhnhgohgpigpigphhphhnhhmhhkhgjhgjghkghmghmghlggkggkgglghlghkghkgglghlghlghlghlgh' +
        'lghlghlghlghlfhlfhkfhjfhhfhgfhfehfehgehhehiehkehkehgehddhcdgechgchhdghdggdgfchechdcgebgebgebgebgdbhdahdahcagcagbagaagaZgZZgZZgZYgYYgYYgYXgXXgWWg' +
        'VVgUUgTTgSSgQRgOQfMOfKMfHKfFHfCEgABfAAf',
      ),
    ],
  ]},
  // m6
  {lead:true, vowels:[
    [ // a
      register(133.4,
        'AbTPRXhnfyv0ysiloury/9/37vxtw2tqv5/9///63yrvCMONJPY1Yjup20hotosw1/3/9xrpyyuppy1//////7y+CLOOKVU5Zbtrqsjfqmms6+/543vtqt/stpx5///////5CMQLIbdklbft' +
        '0jnlkko7w9/8z1xnnx575qn0///////2BQZNKNZi0elmmzkgjwpqv77//91uusqytpt4/36////6BStONPal1gxwrjsklvppu7/72/6oot36spt2/9//////BRlOMPcjrnforlshhtvlx3/3' +
        '/+xrtop1ppsw/47////+BPVOKThjyihnxo0vmvvy0/9/462woy45tqwv//////6xBMRNKYclsjfrlwiflwjoy2/+60rw/t73uouz///////wDHLTQIecfrltopqmwxkqz/8410qonp2vpr52' +
        '///////2DHKWRJiZqegrtpyut1uk5/481+zputx3plv48//////5DGKSQLVYubgtnpjnl9vru347350tiopwwmx1//////73EFJQMMWZnejv8ommp8tn07+7/1tnlrlnoiv4///////5EEKO' +
        'NSVgydhxuksnuynjv//961xpilx8ovx3//////60EFLNLORwa/sysjjjpzetw50745slsj+wop5+//////21EFKOMNQshhpvqijgiumj30750unsegvooo29//////4zEEKNMPSfngqrqqor' +
        'n9oktz230tpkmrr2jr48///////0FELMMMQfbhlxmskqowim0yy3v0pofgpnjly+//////+0GELLKMQhZfk3qlvkvwgt5z05ywmfdcmkhkz7//////12HFLLKIPeYbpwrpqqtxffwx04z2ym' +
        'kgmkjs29//////1yHFLKKHQadZftwumoq32dz756/x15ursxo0y////////6HFLKKHSdcaku0spquthYrty5wtojhaffflv1//////4zJHMJIGTdWavxzprmxrffxu3uuyngmenqqt7/////' +
        '//xzJIMJGGSZUez1x6vt4ndmqxzxwxtolm3zr/9///////25JIMJGGUYUdzwqqrmxnakpxvxqwnpnotmr39//////3/3JHMJGGVWVb1ppomospZsqwwxqukkhoqrp+//////+911JIMJHFWZ' +
        'Vgtxtppnrobdqx2yu1okqprqv05///////3/JIMIGGVZVewyvppmuobjty0zuwqmmormq28//////+//KIMIGHUYWfwvrt6ozjZhtyzwswmkinpur27//////353KIMHGHUZYhs0rpsnqjWk' +
        'w23zsxskqlvpx1///////+6/KIMIFHTZWhv7vstppjWjvt0ussumoqvr0s6/////82y1KINJHFTcXjs136sqlzacx0y4wtpjsopops6//////931JINJHFWbYkpv3tqql8el2611x2qqwotq' +
        'rt9/////////JINJGFWcXjrx2v1rmvfj+w0wxpri7ovqxt//////////JIMJGGWcWiqyzwwpmtgd/y1yztsgyjmnpp9/////////JINJGGWfYepw3rtnkxfZyxtyvsmhsjiqptz///////8+' +
        'KINJGGWgYcpv+xsrn2jd7yy2zrkloplqt1/////////+KJNIFGVfYfnu6uqumvdk31v0vqmksrooopy/////+///KJNJEHWgVcjs8vsrlzecu9v8vsljttsstsw6//////+7JJNJFGYjWdjs' +
        '/wqsktgep5t/wpjsmorlqtx4////9///KJNJFGWeVfkw/yvtowddt4w42rmironpstv/////////KJNJFGWdUdh0/rvqvwfZwzu82triwnruutu4////////KJOJFGXkWdgx6wurmqfXp6u/' +
        'vpiulmrnytt7/////9//KKOJEHVfUfj0/zvtmwfcw1y71plqpsuquvx7////////KJNJEHUeVfj0/ttqoxeau5u6yslkqtqqtsw9/+//////KJNJEHUfVjm49u0unwfXs12//unumrswzy1/' +
        '/9//////KKOJEGUiVeiy5trqmujan5x/7skqoysz0z27////////KKOJEHTcVkm65wz1pxgbsyt94sllqrt7sst2////////KKOJEHUfWhk+/vvrlsfbqys+1trotz0xw01/////////LLOJ' +
        'DIRcXjn/84v1pucbxvs91rnoppvtvyy8////////LLOJDIRaVio89ywznsbdwzx84trqpput3xx5////////KKOJEIQcVil35ywtpshZr1z+4vlnpzxt0vy4////+///KKNJDIQfVhm3/xus' +
        'nuhcrzs/xskstuxwv0x9////////KJNJEHRgWiix7ttmloiao2s5xqlvwssqqxy5/////+//JJNJEJRoZgky+qqokribp5y/4wm1xwqnyuz5////////JJMJEJTkZhlu/ornnrnbv0w51vp6' +
        '35x4446/////////JJMIEJSjagku/nqnlpkcp4q8utpzwsrwzx15////////IJMJEJSmalmu/lqkkoqcs7v82/wxtppuu1//////////IJMJEJSmcgjt5msjlmkdq5p8xyn6ywpyxxw8////' +
        '////IJMJFJTnafjv2mtknmlYn3r4v3n2wypyv05////+////IJMJFISfZflz6oujnrwfo5q/rqkyzzut17//////+///IJLLFHQbTcis155ut5te7/u+upfprsso567//9//////EKNQIHRV' +
        'Qcmtollgiyil20u/yqg2zxvppvx39//86///BWVOSNThZcgfgijoqthc1qy0ulrmooy4515/1/+3//+/',
        'ArcKieE0ikx5lf4OjzMsHugYwLMj5hAow9g3icJdCjbFAvNQjURprnxy9l5Tx/f7Npeq8KStJZ+Ez2mMTh/ZIpzKAvNTmXVhwpCvIr7WzFe+cdWs5M0yKc7HrysR/k6aKz3RAwOVsxYiuvK0' +
        'itEn6dj6dFC+fPxoAYZEsPrMvd0+Q5WhAwQVu07lbyQ+gqZr8pa1T+EQh4pwe3W9LMKQuc2HU7ZdAuWTs07ol6D+WnTly8XrB1ASsfpuXpL6dEOCob0IFKPTAtXTt18pp1B9Pn1ZvcUl8UyY' +
        'zX8sUrGGeTvMmZw+SWV5AuTWw20sqxM9seNhw1rE6LreFMprdnIVSj0MCTs2Y8W7AvQXyJm270O8oUOsDslDwMpxPIleWeqcup4MJDn9c8hDAxPa1QeF9JVpiFZyMATkOULlNCaeNascw116' +
        'SDJTk7v+AzRkAUzN/QlJvTzuKRMfNIga6FSYS0Iam1o2ZOiruGwlA0S1KY3R+TsN5X2V7SMzKCVxUGvDYzInCZi9cTonnN5uA0T3Na7SDV0Q/axYtS01U9o7fLyGfANqGac1cVtZnDtDA0U6' +
        'Pd8UHW8FIZsYfNr8Y8jBqV0IsKVpNbPw1X2S0e7+AyU4Pg6ZIR4+gHiDZIc6V6e6jMu6ktfDiEYQ6a0MDe+tAzU5Pi9bVG6+vOoHgMw8aClFwP0Ul2b7vJmJFYAD7LzFA0V6Pk9acg961TxL' +
        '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',
        '/FV6GVyHVtIVoJUkJUfKUaKUTJUOJTIJTDJTAJTAJTAISAISAISAISAISAIRAIRAIRAIRAIQAIQAHQAHQAHQCHQDHQFHQHHQKHRPIRSJTNKUHLVANVAOVAOVAPVAPWAQWAQWAQUAPTAQTAQV' +
        'CRVERUDQTFQTLQTYQVgQWiQXfPXdOWYOWUOXSPXPPWKPVIQVNRWRSXUSYVSYVTZTTZSUaUUaZUbZUbZUcaVcbWdeXddXeWYePYdOYcTYdVZeUagTbgXbgdcgldgqegqegrfgtfgwggxfgxgg' +
        'yggxggxggyggxghughrghpggpfgpggqggrggvgg0gg2hg1hgzhgyhgzhgyhguhgshgthgvihuihphgkggiggkhhlhhmhhlggmhgnhgqggqggqggpggnggnggnggoggogfmgglggjggjggjgg' +
        'jhgkigkigmignjgojgpjgnjhlihjighigfiggigjigkjhkjhlkhlkhmkhmkhmkhjjhfjhdjhejhhjhjjgkjgijhjjhkjhmjhmihligkihjihjjhkihljgkjhkjgjigkignjgojgqjgqjhpjh' +
        'pkhpkhqkhrkhslhskhqjgskgukhwkhvkgrkgojgmjhmjhljgkigjigiighhgghgghggggggghgfhgfhffgffgffgffgfeffefeefeefeefeefeefeeeeeeeeeeeedeeeeeeefeffefgefhef' +
        'jefkdfmdfocfqcgtbgwagzYg2Wg7Tg/Rg/Og/Lg',
      ),
      register(264.0,
        'EJDRYlgtdYxvhgvwz///7xFJDYYoeoeW8ulkvpt////0FIDiXndjdU3xwmrkw///+qFIDbWodgeWstzgngw////xEIEXWpdgeVptzckg0////zFIDeWndgeVtwydng3///9tGIDoWneghXr4' +
        'rhvk2///+tGICiXmfhhXr7pgqh4///5yGICeXmfhhXr0pkqk2///5yHGCjUthhkcnz2bmou////8GHDhWujjpin82dmys1///8HJCZZqhjrgrx9jos1////+IJCXZujlngtxmnqv2///+4IJ' +
        'CiWthilepxxgqry/////JJBVathkjYsrirr00////6JIBeVvgklaoxpduqu/////JHCjS1gkideqmVlos1////JHCnS0fjhbfqmUhqt2////KIBdXuimiXmrkhov0/////LIBjVwhlkciwmZ' +
        'mn/9//7/LJBfWxhkjYiyjZjl78//+/MJBgX2ijkYgzgYhhz9////NJBoU5glhedqgVinx4///+NJBhVzhjhbdseWhpu3//84NJBiVviijccpeXjnq6///7OKBcYtlhnXfxbakmq/////OJBh' +
        'VpihkYhodcmop8////PKBaYqljlVhvbcpot/////PKBcXnkhoYjtfikqq5////OJBfVllhqajohjipr1////OJBiVkmiqZjljegqpz////PJBhVknjmYknjdfqo0////PJBkVknjnZjnkaft' +
        'o2///+PJBkVkokkZinlZfrr1////QKBiWkmkkYjsifhrq5////RKBdWjokjViufghss7////QJBgVjnikZfkmfkqs7////QJBhWiohkaejojoru6//9/PKBfXiqhndcinqvpv2//8/PJBVWg' +
        'rfpeYhfhwow5////OJBVWftfpeZhggpqu5////OJBQVfyerdXfgXhop5////PJBQWf7fpbaelYhoq8///+PKBOWfygnacdnZfop8+///OJBMVgqgtbabgWh6o5//+5OKBLVgrhpadbeWj6o4' +
        '//97PKBJXenjnZgdmYm1s8///+OKCIXgminceaZUprt0////OKCJXgmkkbfbYVqnuy////PKCIYfkmhZjeZXomuy////NLCIWiljrfcdXXlnvw////NLCIWnmjqfaeZagovx////OLBIZglk' +
        'lbfhZffoyx////OLBJakmjnbchZmfvuy////NLBJYpnioacjaahmrv////OLBJYtlinZemcXinqu////OLBJXvkimYfodXhnpw////OLBJYtlimYgncXinqx////OLBJZslinXgocXjopu//' +
        '//OLBKapljmWgnbXjqrw////OMBLcjkjkUjraXkww0////OMBNbjmjlVjpaXluv0////IMCNgjpgtVjtdYssoq/7//AMRZUe0mqbqqleu00p7wy0',
        'AXYswUkvJJP0TGSwcIsANxAXatyTjyJLQ1XFRpYbeyLaAYca0Sk1IPXpeIUnTlbzOYAYdU1Sk1HRWnvMTkLtY0UUAYdU0Rj0GPUlzLRhInVuKMAYcU0Ri0HPWjlKQgnexqIIAZdq2Tj1KRah' +
        'kOZlpSzlGGAaeu4Um4OUfclSisuS4kIKAcft7Xq7TXlQnfsumP9kKQAeifAeyAg5rEkxzibTKoLdAgknDi5Fm+x9k05TgYVqQpAhm2Im+K0GA2pDTFvc9YH0Ajn4NrDQ8PN7sPb+93ATEWAj' +
        'o3NuFQ8PMHqQb9AqfVPLAko5OzISBRQ9nWiGG0fYX5Ajq5M0HU9SNb2VjECSXhZyAiqsKxDU1KId8Sf+0PNlZeAipyJ2CR0KDW4OZ1yCpJUaAkrAOALbEYZR8a5WivfF51AlsAQANhFbadLh' +
        '7UfhcL4+AltBQAOjHcbdPj8X0miU3LAltDRAPnJeejUoAaitiZ4MAku/RoNnHaeuYqBXaukk8/Aku/QoMnHagxbtCXcvloA+AlwBRrPsMim2i1Jdl0srIDAmxFUtTwTprEn+Qnv9wuQjAnyH' +
        'VvVyWqvFsFPovFxjSeAozJXyZ1bt1QwLUu3L2XbvAo0KX0a2cw3M1TWw6OiLbvAn1OX1a3bz3L3tXx7OiGatAo1QX1b2a01M2zXx8MpEcoAo2TY3d3a12O22ay+MsEcoAo2YY3f3a12Q36dx' +
        '+NpLcoAo2bZ3g2a11Q39ft/OoMhoAq3Uc6j4d45T8Bl1JV1LlyAq4Re9m5f78V+Jr4LZ4Jl4Aq5td9l5f55V7KrzGUzHk2Aq6xd+n5g68W6Ir0FU0JnzAr73fAp6j9Cb7Gs5Ja6Qt3Ar97iD' +
        'u9pCHfACj+Oh/YzDAs++jEy+rDJgDCgBPkBZ8GAs++jE69qBIfDEgBOiAWtEAs+AjEJ9pAIdIFiEPhDYvGAs+BkES9oAJeLIlGQhFbwHAs+AjFR8kAHfzKoGQfDiuJAt+CkGW8kCIi0MrKTg' +
        'EjwOAu/FoHc+mFNn7RuBbmIk5aAt+FnKb9jDIn6Sr2Zj6n6VAt+EnKc6jBEm5Rn3Vg3o1PAt+GpKe4kAEn7Tk7Wi7q6SAt9FpNc1jAEp+Xe9Vk8u6RAt8FqObzj9Do+ad7Pg3w6MAt8GtMdy' +
        'm8Eo/Yi/Rg6tEHAt8FvNbxl5Eo+Hh5Mc6l//At7EwQWwh1Bm8/dvEWnZ15As6DxPStdw+i39Xr+RgYe2As5DyPQsat8f08Uo8NgWf2As5DyNQrat7d07Um7MhTkzAs5D0MQrbu7d19Vm7NkV' +
        'r2As5E1KSseu8c2+Zn9OuXq7At5F5KWvit/b4AesDU1bvAAt5E8JVviq/Z4/fsCT4ZvBAp2+5IRpdl6Uz3Yk2LpOb+Ah27tlLlIp6prwQjyTnyZA',
        'wAKmALdAJXAFWAFaAGeAHgAJiAKYAGYAFpAFsAGiFKxFJkKJSLKYKIsPFiSKmUGqXEgbLhfMheLoiFfgJqlEjlJfkJdkHdnHdnGbnEkqJprEdpGfoIfnJeiIfiKcgHfiJgiLbgFehJjiLbgG' +
        'dhHgiMcfHZfEfgKcfGXeEUeHUeHVeGYeFceJfdMgZNdDOXAW',
        'wAbtAbrAbpAbmAbkAchAcfAcdAcbAcaAcYAcXAcXAcWBcWBcXBcXCcYCcZCcaDcbDccDcdEceEcfEcfFcgFcgFdhFdhGdhGdiGdiHdgIdcIdYIcVHcUGcVGcYHbcIchJclJcpKdtKdwKdvLd' +
        'sLdoMdkNdiNdiOdlPdqPevPexPewPesQeoRekRefSfbTfXTfSSfPRgPRgTRgYSgfTfmUfrVfsVfqVfmVgjWfiXfiXfiYgkYgmYgoZgoZgpagqagqbgocgkcghdhgdhhehifhhfhhfhhfhhfh' +
        'hggkggohgphhohhmhhjhgghgfhgghgkigojhqjhqkhnkhljgjjgijghjfgjffjfejfdjfdjfdjgekgfkgflgdlgclgckgdkgdlgclgclgblgblgblgdmggmgkngnngpogqohpogmngingeng' +
        'dmfemgemgemffmffmffmfflfflffkffjfejgeigfigfigfigfigfhgehgdhhchhdhhehhfhhfhhfhhghhghhghhfhhdhhbhibgidhiehiehiehighijhikiijiihhifhidhjbhjbgjbgjchj' +
        'dhjdhjehjfhjghjfhjchjbgjcgjdgjcgiagiagicgifgihgifgiegicghcghcghcghbfhZfhXfiWfiWfiVfiUfiUfiUfiUfiUfiUfiVfiVfiVfiWfiWfiXfiYfiZfiafibficfidfiefifei' +
        'feigdigcigbigaifZifXieVidShbPhaLgZIfXDf',
      ),
      register(354.6,
        'DELZjZhpjjm1//7/DDPZfZjzqco02///DEObgZiwndo26///DEPbhZj2pgr08///DEPahZk3memz5///DDRViZo3mdkx+///DDiTmcq0rekz/8//DDXRnbsyuhhy6///DDURkcr0thjw4///' +
        'EDMOhequvvrp7///GDIOdcsgwqzw1///HDGObfrcvl0v17//IEEPaewZoiqu8+//KFDQZcwYmfmr79//LFDRXZvYiYjk5///MFCRXauWjUik19//MFCQXZpXjSgky7//MGCSYaoZlThnx9//' +
        'NGCSYXkZlThrx7//NGCSZXjYlThuy9//NFCSaXiYmUgvx///OGCTaZhalYgvw///PGBWcZhalXkuu///QHBXdahbnYjwt///QGBXdagbsbfzu///QGCVdafbpXg8w///QFCUdafbjRppw///' +
        'QFCScZfclRjvu/+/QFCSbZfakRh3v///QEDSbZfbiOf4z///QEDRcYfZdMfoy/++QEDQbYfbgNct4//+QEDRcYgacMen////QEDRbYgaeNep8//+QEDRdYgZcMhj1//+QEDQcXhYcMjl3//8' +
        'QEDQcXgYbMin///9QEDRdXhYbLgjx//+QEDRdWhWcMgo0///PEDQdXfYeNku//79QEDRdXfYdNix6//+QEDReYfZhNkw/888QEDRdXfXdMfx8//+QEDRdYeYgMky98+9QEDRdYfXfMf05/++' +
        'QEDQdYeXlMj20879QEERdYeWfMcvy/+/QDERdZeZlNi10/6+QEEQdYeWhLb5y///QDEQdYeXjMcvz/78QEDQeZeXlQiq1+66QEDPdYdWgMav5799QEDQeYeXiNbt2+/8QEDPfZeXjMbs08/9' +
        'QEDPgYeXlNdu0979QEDPgYfXnNesz+66QEDOfYgXpOhry+66QEDOfYgWlNcs3/8+QEEOfYgXiMbu2/9+QEENeYgWoMipy/56QEDNeagWiNvpx/43QFDOfagWkNznv+42HEFLaWmYcObn0///' +
        'FCVUZXkUacgrnx3y',
        'ATheEAszITEq/oFZASfbC/rvDS+m5hFhASfbD+rtAS+l5QG3ASebE/tsBTAoBSE9ASeYE/tsAR/oGbxAAReTA9tp+O9hBXj7AQmR85wt6L3Y8SZtAP8Q52zr0IzP7QRnAQ/Q313mwIyRFTVs' +
        'AQAQ0zAkqMxTQaUtASCRzzKorn5UYeWtASESy1Rrxu5XaeXRATGTz5bw301ncndUAVIV08n0776uhsYjAWKX2+u3BD/vt1SxAWLY2+y4FFBut7C0AWMZ3914GGDtt9H+AWMZ3+23GFErs7BB' +
        'AWNZ5+21FEDpq7AAAWNZ5+2zFBCmo4W9AWMY5+1xF+AkmyW7AVMX692xF7Ckmu1+AWLX8+4yC2Grlr//AWLY+/70F2LxnsWAAVMZ+/61L1Ktmsj7AVMY//6zG0K5kri4AVNXA+5v+zI7hpgx' +
        'AVNX/+2t7wI3dletAVNX+9zr3sI+XgbqAVMW98wmvpL1QgWkAULX/9ujrpPyMfSeAULX/9tjpoNxPaRfATLX/8siooPtYZOdATLXA8tippRtl/NeATLXC9tipqYtuAKdATLYC9tjprZtnCOf' +
        'ATMYD9ujorautCPeATMZF/vmqvjv2EOgATMZG+xosxkx1LUjATOaF+zqtzc20SamATNbF+1ru0b6MUZnAUOaE91sv1V+NTZnATNaF91rv1c9NUYkAUOaF+2sw2cAUWamAUOaE+1sv1b+XUbm' +
        'AUObE/1rw0a7YSalAUNbE/1rwzdvZQZkAUOcEB3tz2egaVcpAVOdEC3u12gYaXesAVPdDD3w42eObYguAVPcCC3w50YIeWftAUOaCA1rxxa+bUclAUOaDA2rxyd4aTckAUOaEB2sx1g7dUen' +
        'AUPbFC3vz3jAgXfsAUPbEC3vz3jBgUcsAUPbEB2vz3kAeSZrAUPbFB2tv2m/fSYoATPaEB0rt0k9ePWmAUPbDBzrz0h9cNYpAVQbCBys81c9cKZvAVPZA/vo7xT6ZEWvARMU97qeHqSwR7Yu' +
        'A2KOL6IXIhLjG8ts',
        '4AN4AG4AE4AF4AJ4AI2AHwAIvAJmAFjAEiAEeAFYEMbKJgMFeOGeSGfTFfVFeXHfbFbeJdhIggEggEdfIhfEigEghFcgLghEdhKegIZgPdgKdfJYgRchLifGggHljHfgIjiGjhGljHfhJkjJ' +
        'ghIjiHqmMgiIgjHfjJijGkkGklGjjGkjIokNsnRtnUpBWTAh',
        '/AR/AR/BR/CR/CR/CR/DQ/CQ/CQ/CQ/CQ/CQ/CQ/CQ/CQ/CQ/CQ/CQ/BQ/BQ/BQ8BQ6BQ4BP2BP0BPyAPxAQwAQwAQvAQvAQvAQtAQrARpASmATlBTjBUjCUjDVlDVmDVkEWiFXgGXgHYfIY' +
        'eJZdKZbLaaMaYNaWObWPbYQbbRbeRceScfScgSdhTdhTdgTdeUddVddVdeWdeWdeXdeXdeXdfYdfYefYefZefZdhZdhadgadeadcaddbdeccfdcedcddccecbecbfcbfdbgddhcfhchhchhc' +
        'ghcggcggchgcggcfgddgddgddgefgeggdhgdhfeifeigeigeigeggffgggggggggggfghdficgidgiegighhghhghhfghegidhidhiehiehheghcgiagiZgjZgiagibgicgidgheghfggfgg' +
        'dfhcfiagjZgjYgjXgiYgiZgidgighhiggjggigghgggggggghggjhgliglihlihjihihhhhhfghfghgghihhjhhkhhkhhjhhjhhjhhkhhlihlihjihhhighifhifhifhihhhkihligkihhhi' +
        'ghighihhiihikihmigojfqkfqkfpkfmkgjjhhiigiigihgihgihiihiihhihfiieijfijgiiiihiihiihjihkjgkjgljgkjgkjgkjgkjgjjhjjhjjhjihjihkihljhmjhnjhojhqkirkiski' +
        'skitkhtjhtihthhsfhsehqbhpZhlVhhRhaLgSDf',
      ),
    ],
    [ // e
      register(134.6,
        'ATSVcegqfeggaZafosyWkwsv6/0rqoy0ujyu////////BKOVZaip0okkvfgsnqkihmwyzz0yttv34/qt05555555BJMQXdnoxnjjtmignytncltv05//73z2+/zr2tttttttBJLOWeqowjin' +
        'vhefiqtfbo5z2369zxsz2yqv6xxxxxxxBJKOVftqsjghpdbfoolpoz0yx23+/ssz3y22v3333333CIKNTc0vtlihneacnrljiwuv12353905wrvxvzzzzzzzCIKNUdvvonlmzmfennkdd037' +
        '35401nv9xoy+w2222222CIKNTcpyopmlwmiimmjgl25104348u11zx13x4444444CIKOUcpynkjlrkgfmrolk04003452t17/rzy4///////CHKPUbr0pjiltkknllmgetxzx05vwnw28198' +
        'z6666666CGKQVbmroojfkcdkklpckvzxy15//t01z7z228888888CGJSWZkutwkgrWXkgodbZrww1xxvpts3y2ww10000000DGIOVciq+3vrrlgflqmgalpvv21ztzt1/zyuz///////DGIN' +
        'VchsvwrowfeggnfeYqpqrsy13+16yxs135555555DGHKUdgrrvnjxbcjhkjYahpvyuv1z4y55xxu////////FGGJViitpsmjwcbggleYhsvvx5+929v144z3////////FGGISfhzsrkhzYZj' +
        'gmhgbnnrtvz31/36yxrz45555555FGGITdj4rromvpjihhgaomqqrrv2vrt441vy/2222222FGGISbgpmllmrhjmgfcZfsomnttzyu0+62s5/+++++++FGGISdgqnmnruacohigaejnqsw1x' +
        'su0/43pv/5555555FGGIScisvnkkxccieicZfoqtrrswotzz40w479999999FGGITbhooommvolkggbacmkmmvqtmpy+twyx/+++++++GGFITbiqntlh2ffogfbabmmnnunpjpx7uuu1/333' +
        '3333GFFJUchomqmjotplihdZZkknnrpppv3/zxo3////////GGFITbjtprkhvdbfegccakjmknlpnsw75233/7777777GGFIUcjuqqkh1eemhidWhmpqqqnox05/60t+////////GGFITbks' +
        'mohdtcbhffcYbiilknijjsu6xv2w/7777777GGFITbksmmfcobbjiicUclklikijltx60xx5+///////GGFIUbkqklebpcdpjfbUfkjjimgikr0+tuu2/xxxxxxxGGFITajnjiecnbdnkhdT' +
        'djmolnfgmv5+su8/////////HGFITbjoihcanbcplicTekllhkcelt05ruv1/wwwwwwwGGFITbkqiicZkZbnihgWfjjkhlceks02wv4+/1111111GGFIUbjojkdanabniffZejjlhjbcit10' +
        'w29/3yyyyyyyGGFITbioijebuffnkgdYdjikgicdit03u32/82222222HHFHSblpjicaredllhdXfljmiggfkv174z4/////////GGFITajpikdaofgojfeXgjjlhhefkt584uv430000000' +
        'HGFHSainjmfcubbhigeZckkokigfly03y10/29999999HHFHSbkqjjcZsgeikjeYaiglhffejry6yx1/+///////HGFHTaimihdbpefnlghagijmhgddir11113/77777777HGFHTaimhfba' +
        'leflnkfXeiimhgdcis0310v/37777777HGFHTahkgfaYkabnokiagjikggdchoy7+z4/9zzzzzzzHGFHTahmgfbZmcdrmkoYgghjffbbgoz//3z/53333333HHFHSZgoihbZodeppjmafihl' +
        'heeeksw413r8/1111111HGFHSZfmhgbZnfgqrlkYdghmhfbbhox6/0y/51111111HHFHSZgmheZYsggowpmZfiilheccjry58xv++4444444HHFHSZgmifaYjegqpjkcfkjpiddcjov46ty/' +
        '53333333GHFHSafmkgcblhhllijdhjhlkgmhknu747w6////////GHFHSahmkhcajffkmgndhihnmehdgnv94w0//3333333GGFISbhjigcaifglkindghhmnficeox/7wz9/9999999GHFH' +
        'RZgilhcacfimpiifjjijlghddlw86x08////////GHFHRagjojebcfginhgifhiinigeemy68x5/////////GIFHQaghmjgeehjlpmslegkjoicggo0741//////////GHFHQahjoleabfgh' +
        'nnioghkimhbgfm0+////////////FHFIRZdfkldZdjpspokjfjljmmehip07004+////////FIFHQZegjlheouyyxshhhinklkeglmw873//////////FHFISaegjlgdhrxu2vifliljkmfe' +
        'inx/+69/////////EHGISacflnhcfnvuxtgfoklklnfchmu49+/7////////EHGJRadgkoheqvuv5ujhlklknohdjqv5/7/8////////DHHKRZchjqiccjootufhsqrmpqhgltx69z6/////' +
        '////DHHKRZdijrhaclur1zhhqjnlppfelow///2/////////CHJMQYcjkoibXgvty1vhonrpoogelrt22v49////////CJKMSZgmjlfadmwwzusltrwqptokruu57v+/////////BTPLRfhq' +
        'ntojoqpnqtnpqlnptvsqqwt03z14/8888888AVTRTaomjqfZcgkklt3miltusuxpjpwy5zxz37777777',
        'AyIMNFfZTXSLENPRsHLNS0B/FmrHXV3pCB+XBXWDefIGA2RQgP+XTc3LHK0MqLYCS3NbOqLvRvyf8C9HE+NGSFVwA4TUoUDfTu5uFJ3ZoOzGU8YBo0LmQvsk9bNwW7KX9lSqA4UWqYHlU5Fk' +
        'GT8gnK4Ui6e5lDhY1nssJcOLcLnZ4rQpA4UWpYWoQ6MgFW4RrN4YkxX4dDic0CIBfYRPfRuZ4tRmA2SUmTgqJ1EY6RyNlEs7ZwY3e9XdYSMAsPRMCV7d7m/YA0RSjPmtEt8VxJlFg8lxnCTu' +
        'EwGdMWTFYGMOvL5XAd5dAzQShLntCt3QUGg6b1ar4GAa9j+YAOTTacUjwCxNBN/VAyQThKoyAs1PXIjBfzVl+AFkElDfEMGSZfRl4EvC6H7LAyQWiJu46m1yBNnIo4al71MtIkGcgVDG6uH1' +
        'DU0W6M/FA0SZlK055h73OPlPlkfhCpHsHdGcuZvB89+IyJwc3U9oA3UhyQ9cElD9UJQaioIg7r+BCT3etks9NBACtHma4c6qA5Ws8UChG5Afc6c/i3WyLwH4HiLkdkmzw3g0bDnb3h4DA5Yu' +
        '8UEj/OmYi1c7g8dvNsKqJsMTjoiiy6fyXusetgnIA5Yw8UDj6Dfei3X/cCepLqRoKlGcxlqbz8cxXo7ckViNA5ay9lFk39elh8cDlJi1StX0WqNXJmTq7CywnuE4/MRNA6ax9rEpzicqk6iC' +
        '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',
        'xBZhDYQFYIGXAHVAIUAJSAJSAJSAJSAKSAKSAJSAJSAJSCJSFJTIJTLJTOJTRJTTJUVJUXJUZJUbJUcJUeJUfJThJTiJSjJSkJSlJSlKSkKTkLTkLUlMUmNUlNUgNUZOWSOYPPZOQZKRZGRY' +
        'DSXFSXJSYMTYQTZTTaTUaTVbTVbUWcWWcWXcUYdSZdRadSadVbdXbeacebceddeedegdeideidegdffdffdfgcegceececcfbdfcdeddefeegeeieejeekfelffkffjefieghffeffcffbff' +
        'bfgdfgdfgdghcghbggcghdggeghfgheghehhghhghhhihiihjiikiikiinijnijmijmijmjjnjjnjjnjimjiljikjijiijiijiijihjihkihkihjjijjigjigjhgjhjjhjjhkjhkjhkjhjji' +
        'hjigiifiifiieiidjifjiijikjhmjhmjhmjhljiljiljjmjjnjinjjojiojjpjiokimkikliikihkhjkhlkhnjimkikjikkilkinkinkhmkhlkhikhgkhgjghigjigkigligmignignigoig' +
        'pigqihpignigmigmignhgnhfkhgghgfhgehgghgihgkhgjhghhgfggfgfgffjfekfeifedfebefceeddefdegcefcdecdecddcccbcbbcbbcbacbabaZbaZbbZbbZbcYacYadXadXacXacXZ' +
        'bWZbWYbVYaUXZTXYSXXRWWQVTOUPMULKVGITBFS',
      ),
      register(265.6,
        'CHMZWXVTcWcmrmggu//666BINdXXTPaWfnojeqy//666CHOfWWSPcZkwqfeu8/+888BHRgWVSQaYoxuecr//3333BHRhUUSPWWmtogjw//1111BINfUTRQZaooken0//2333CHNfVTRPYZol' +
        'kktz//z000CHNdUTRRZYkjggr0//1000CHMeUTRRYZkihgpz//2222CHMdQQQRYeihick0/95666DFMaOOQTVTfgZdp4///999DFLhQPQSVXjqkZk3//////EEKeQPQTXWkifYjy//////EE' +
        'KcPPQSRSmlhVdo8/////EEKbPPRUYXiccciw9/////FEIdPORVRVovgWer+/////FEIfQORbTYomeXfs4//999GEHZOORZQVmqZVft//8888HEHYNNRZPTmpZUer8/////IDHXMNRaPUlpZT' +
        'dq7/////IEHWMMQaPSjlZTcs6/////IEHWMMRaPTkmZTdt68////JDHXMMQbRTjmYVet5/////JEGVMMQaQTgjYUdu55////KEGTLMQZQUgkZVdr1/////JEGTKMRWRVgjYVfq08////JEHS' +
        'JNTWSVhkbYho1/////JEGTLNSWRUfhYYjo01////KEGSKNSVSVdiadgmz4////KEFSKPYXUYbkihck03////KEFSLPWVUXbijbbl02////LEFTMQWWVYbgjYZk3y////LEETMRYVVWdhaWZm' +
        '02////LEESNRWXWWcfYYboy5+999MEESMOTYVWhdWafqs6////MEESNOSaVVhcYcrpv/////MEESOORbUVhciZio0/////NEERNNQcVXfcfYgp0/////NEEQNOSdWXecdbgnx/////NEEOOP' +
        'SbZXfcaedn1/9+++NEENOQSaZVidTSaoz/////MEFLNSZfUSffQSfks/////MEGKKPWjUSdhTXemp/////NEHKINUgUSehVSbmr/////MEIKHMVfWWfgZQbjy/////NFHKHMWdbcgghTZjs/' +
        '////NFGKHNabbcfeoWYlo/////NFGKHNZaYXeegXXko/////NGFLHNXYYVeedXYkq9////NGELIOXYbXfccZakx/////NGEMIOXXZXgebYbqu/////NGEMJOXYaYhfcZbqw/////OGEMIOWY' +
        'YXhebXaoz/////NGEOIMUYVThdbYglv7////NGEPIMUZVUhcYVdoz+////NGERILRZUUhdYUhjs1////NGERILSZUUhdWUimu3////NGERILSZUUhdWUhlu2////MFFSILQZUUieXUgkt1//' +
        '//MGFRIKPZUVidWUhlu1////MGFSIKQbUWjgVUhow2////KFERKNUbUXjdUVjtx/////HFEUMOSZUXkmkqt185////CIKZPRWefhqjnx0qwqz000',
        'ALHWz0HATVFw/HH0J60QftANIW17IHXWFyGRM0LyOTi1AOJc5ALRdZH3KYTBOunbF9APMk8EOXjgDKRcXZSqwxL3AQRuAKRcoo2cvjZcQxy7X2ATT7FUWhyuqs8siYWIj3pCAXVBMcdrB737' +
        'N42erPr7CPAZYFTjk0LKAIaYXsuUCk2dAddJbqp7QMCOhcizyXNnCmAklToDHXAJxHmYjxlXaQPlAlmZqDLa8IuGnZmSkWtMVjAkmZn/KS0+vIjVm9cSs8NqAjmWm9KWz8wLfXr+bYh/ixAk' +
        'oQoAMf2/MHSft8cHeBh/AmqhtIXoBUKpG0LoQ+U+T8AnrOtIXsCWuqp4LeK0JzN0AnrKuGXqDWlsn3MeMzJ0TzAnrKvFZqDVq/o3LhBuJ4b1AmqIuBZnAQoBlyFe0nE3Y0AlnEs9Si4Ie7cp' +
        '5SqAggBRAknEs8Oh3Gd7bo4SpFjfBSAkmDs7Lh2Eb6Zm2TnFkY+IAklDs5Kg2EW7Xm1QmCkY5CAklCr4Id0+U6VlwAdDYZ4+AjkCp3Ibz4U5Vks4XJKc+zAjkCp3Hbx3T6Wkp4UPIeFjAjjC' +
        'p2Gcv3T7Wkn4TJQlEjAjjEq2Hew5VCaqo8aLY+RoAjjEq3Ifv5VEbyl9ZVk9PqAjkFr4Jfu6XGeBl+Wd17OtAjkGr1Kht9aRmIoBYkB9RxAjlHrxLhp/bXDMrETrL+TvAjmHqqLhkBdgGSwH' +
        'LwVBTnAjmIqnMgjCelKXzKM1hGRoAjnHpkMdjDbqNe3vN6e8PsAjoHomMdlFYtQ014T8S5MjAkpHppOepFbySFyIa7T/MXAkqHqrNdq1fzAK6XT9L9MYAjrGsrIdr2izAOLrW9F9KYAjsHws' +
        'Ies7l2DNa4b8HBLYAkuH3tLbuAf7HRkgY9ICMVAkuHBqNWwAU7LYmkjGDAJTAkuIIkKVzBV5Q6Zn0UN+OTAlvKMmHV4EZ2XGep/VZ9WVAluLPoGU7FcxbMfrCXfALWAmuNTsHW8Kg2hWl0Cc' +
        'CMcaAnwQV0JY0Qm8eds+Ht9QpiAnxSX+MZ0VsBYjzIN/0TxuAoyVZFPc4axJdo7STMqb35Ap0XaIRj9e2OjuCYYbni3CAp1YbKSmAe5QkvHebghlzGAq1acOVlDf8SnxMgfuom5LAp2acTXh' +
        'Fb+RowPZm2tq/QAo1ZbXXdEC6MipOHiwse+2Ao1ZdbafHH8PkpRKl0zbA6An1ZfecgJI+QlobNo18dJ8An1ZgfeiKKASmqkPq1DhM/An2ahhfjLLBUorrSs4IlSDAn1aijhkMLDVpstUs8Mn' +
        'dFAn2ajkikLMEWqsvXt9MqdGAn2bjkjmNPFYsvxZy+FuWLAm2cjolpPUIbuzxiCDG0TWAl2dktqrRYReu22mGG+pSOAgvdjpyvUeZts+1jIrtaWA',
        'IANIANIANIAQTAOfAKlAFmAFmAFlAEuAMdDKgHITJEqJJeNKkQFeTKeWMgaKdbNgcKldGifHfhKehMciNiiFfjKdlLhlHimGgnJlnFfnKinGhmHkmEjkGjjGfiKcfQbeOcgQdfPdfOefMhhH' +
        'ijGlkEfkLgkJfkKYgJdfNbbPbbPbZPaVOcUPgTMlNNrASxAa',
        'AARAASAASAASAATABTACTACTACTADTADTAEUBEUGEUKEUPFUTFUXGUaGUdGUfGUhHUjHUkHVlHVmHVmHVmHVmHVmHVmHVmHVmHVkGVkGVkGWlGWoHYrHatIbuJcqKckLbfMadNadNZdOafPa' +
        'gPaeQbYQcURdTReWRddRckRbqRbrQbnRchSdeTdeUdgVdhVdkVclVdkWdhWeeXfdYgdZhdZieaieaidbiebigchgchgcifciedjbdjadjcdjgeiheiieijeilehlehjfiifiigiigihgighi' +
        'fhighhhhhhhhehhbhgahgbhgchgdhffighigjigjigiigiigfifdjecjecjedjedjeejegjehkeikejkekkejkeikeikfhkegkfglfilfjlflkflkfjkfhkfglfhlfilfilfilfilfilfilg' +
        'hlfjkfkkfkkfkkfkkfljfkjfjjejjekjekjejiegifehgfhhfhifhjegkdglcfkbfjbfiaeibeidfjffjegkcgkbflcflcgkdgkfgkghjfgjdgidfidgidgifgihhiihiihihhihhiiijhij' +
        'iiiljimjimjiljhkjhijhgjhfjhejhgjhgjhgjhgjhgjhgjhfjhdihaiiYhiYgiZgjagicgidgicfjaejaejbdjbdjbdjccjccjccjccjcbjbbjbbjbajbajbZjbZkbZkbYkcYkdYkeXkfXj' +
        'gWjhWjiVjjUilSimRinPhpNhrLgtIgvFfvCewAe',
      ),
      register(353.0,
        'FFPILPTssln5////GEPHLSWkpjsz////FEPHLUZhngoy8///EEQIMUZkrs366///EFQINabilfoy9///EFPHOgdljblt////EERJObbrossy////EDWKPabqxrwy////EDWKQfdmoqv0////' +
        'GCSLOVcfsmu/v+//FCVNPWXcqhm5v///GCTOPSTbspnz0+//GCTOPRTdmkv35499HCYOOQScojs9////HCSLNQRbido64+//HCSLOQRagdo837//ICQKNQRaebj01366ICRJMQRZfajz3///' +
        'ICRJMPRaeaix2///JCRILPQZdaiy////JCRJMPQYdZk1////JCRJLPQYdZk37///JCUJMQOWfbn1/7++KDUILQNVeXj1/688KDTILPNVeVh2////KDTILPMVdVh2////KDUHLPNVdXj1/877' +
        'KDTILPLUdXi15/++KDSHLPLUdWh2/8++KDUHLPLTdYkz7344KDTHLPLTdYj07455LDTHLPLTdYk47244KDUHKQMUfbl0/744LDUGKQMUfbky/422LDTGKRMUeZjz//77LETFKSOWeZjx9633' +
        'LERFKSOVcTfz5/77LESFKSPWbUfy3+77METFKSPWcVfy5533METFKSOVbUewz/77METFKRNWbTdvy955MESFKRMVbRctw/66MESFKRNVbRarx655MERFKRMVaQaru866METFKSMUaSbtv/66' +
        'MESFKRMUaQaru533MESFKRMUZQbty344MESFKSNVZSdux555MEQFKRNVZQbxw222MERFKRNVYRcvx122MERFKRNVZQbtx122METGKPMUaQYr3322MDVIKOLSZRZs6/77MESHKNLTaPXnz022' +
        'MESGJPLTZQYtz544MERGJOMUZPYs0555MERFJPMUYPYt1766MESFJPMUYPYuy677MESFJPMUYPYv1455MEUFJPMUXRax08//MEUFJQNUXUdy3122KEUGJQNVZVfz5022FDQNPRQZcanz/z22' +
        'EDPTPPYemZivww00',
        'AVbt3/Oc2/HCKCMfAZaw+ERl6DVD3MQdAbc0FLXuIOjP9TcqAbb1JNZwAJeNBSkrAaa0JNez/GRL+LMuAZazCLg0+GPK7NFtAWZxwHk07HM7AUCeATatuBiz7BAnMC+XARXp67ih3z5MmGU7' +
        'AUSqAMkg106DhXw6AUQrCRjeqxz2cE56AUPs/UkbBpt2YX+9AWRwAVnqHTcDco7FAVSxARmuGLVRqpvFAXUyASrtHNYStGiTAYVzBTuwJOaQ3TkYAZW0BUxyLTeSAVkfAaX1BUy0MVgTDVKi' +
        'AZX1/SwyJTePAPBeAaY1/SwxJSeOBBEzAZY1/RuwHPbNF873AZX09PpuEJWG9PszAXVy6Mhq++Q39ShoAXVy6Mfp++P0JOfhAYX08OjsDET6LSknAZY19NktECU8GVjqAYZ1+MjtEBV/Kahq' +
        'AZb2/OkuFFYBOhitAad4CRpxJMdHUvn1AZd4BPouGGdDWql0AZd3AOnuEEbAZnlxAZe3/OnuFEb/ankwAZe3+NltDCb8ZdgtAZf3+NkuECc7WaivAZe18KhtC/Y1TUdqAYe07JfuCBWvTSbm' +
        'Aae2+MjyIJZuVYkvAad2+MjxJIZvUakuAZc19LhxJGYvRYfrAZc2+MizKHZuOZfrAZb2+MjyLIZqNXfnAab3+NmyOMapP9knAab4+OoxPNaoPAkkAbc6AQr0TReuUErsAab5APq0RPduRCmq' +
        'Aab5APqzQNctPCloAab4/OpyQLbuO/iqAac4AOrzRMczV6gzAbd7CRy4WTg6bR64Abc7CRy4WSf8YNz0Aab7BQx1URc5WLqvAaa8ARuyRPb5WIimAZZ9ARrwONbWVEZfAaa9BTszRSedUIgi' +
        'Aab8ARryRPdbQEekAbb8ARtzSQdXRIjnAbb8ARuzTQeWRJkpAab7/QtzRNcRNFeoAaa6/PrxQLaNLDbpAYb59MnvLGXFG5YoAWe27JjsEAU7BiZoAVb06Hgq/7Rz8eWlATMx8Fho+5Pg5gLi' +
        'ALBv7Bgj/E4Vem7U',
        'WARSAKOAFOAGMAHPAIaANlAJpAEYAIaAKXCITDEhLJbILbILYJJaLMcMMbPLdRObTMiYKhbLebQgaNhbLfcOccPieMgeOggOigKjjKkkIklIfkOikKjmJjoJjoKioMipNhoOlqHjpLlpIloI' +
        'gmOjmKjmLmoHmrIgqPlrIioNjpLlpIopGsqJvpNxhQtCUVAi',
        'WAaVAaUBaTCaSDaRDZQEZPEZPDYODYODYODXOCXNCXNCXNBXNBXNBXNBWOBWQBWRBWUBWXCWaCVdDVgDVjEVlEVmFVoFVoFUpGUnHUiHUdIUYHVVHVUHUXIUaKUdLVeMVbMVXMWTLWRLWRMW' +
        'TOWWPXbRXgSXhSXhRXeQXcQYbRYbRYaRYbQYbRZbRZbRZaRZYRaWSaWSbYSbaTadTadUadUacUacUacVbbVbbVbbVbbWbcWbdXbdXbcYbcYbbYbcZbeZbgacibcjccjddideheegeefdeede' +
        'edfedffdfgdfgdfgdfgdfhdfhdfiefieghegfegdegcegbdgcegdehffhgfhifgjggigghgggggfggfgggggggghggihgjhgihghighighjgjjgjjgjjgjjgkjgljgmkglkfkkgikggkgfkg' +
        'fjggjghjghjfikfjkgkkfklgjlgilgilgjmhkmhjmhjmhjmhjmiimihmihmiimiknilnikniinigmifmjgmjhmiinijniknilnilnilnjknjjnjjnjknjlnjlnjknjlmjmmjlmjjljhljgkj' +
        'hljiljiljjljjljjljjljjljjliiljjmjkmjmnjnnjoojoojmojjojhnkgnkgnkhnkiokkoklokkokjnkinkinkinkinkjnkjnkknkknklnklnkmnkmnknnkonkpnkqnjrnjsnjtnjumjvmj' +
        'wliwkixjixiixghxehwchvZgtWgpSflOecJcTCa',
      ),
    ],
    [ // i
      register(135.0,
        'ASUgnux69///59umkoszl2vv3wqu4+2/0622///8////BHLgkoz1+3///1ukginicgmq1vzzx+24/212201/////CGLgkq22681//zwnnhlhdmup0swvo9zz/x9/sty/////BHLeiny3452/' +
        '/4xxmkmtdcnn3uv2py13+t7+3244////BHMehozx4xz//2/ul0olmrsq09yl14x24//yt86/////CGNghkv11u0+680mfjjebknvxvls475+35xt66//////CFMmkmu11v4//9qmhphYglrw' +
        'ntlnwy1x52157///////CFMllnu01w4//6vkdngebjmrpuon3w+x3541/+//////CFMnmow417//+5xkajeYXjlrovwo6y366+016+//////CEMirs29606/20odbeibdmoy5yvy8yy/1+81' +
        '////////DEMgpt56813/87pebjmfbuu1wx/lwvs3s44w////////DDMfq296+0+/+5vhihpibpwv6s/q09792///6///////EDMbmw218/297ymdbhjYVsqvop3bloo8r92z//+/////FCMb' +
        'ksu02x1/40lcZedVZkopv0merp3y9+098///////FCMaksu14xy/5zkdYfeWUkltlnhdtkqrw748////////GCMalrw38v0/1ymdZgfUViowlnmfwfqqp70y+///////GCMakrt32w0/51of' +
        'ahbTXgnnjpdZfgsu06x357//////GCLalpwyyp+/7/rimiaWhppoooXidfsp3rw5////////GCMakpv0ws1/28sjgqaYloqmpoYkfepitx3+////////GCNZnmx1zwv/3zpkgpfXdhrkosdg' +
        'ghppt2w01/2/////GCNZnnw1wtv+29upfndicnnmmqZeeeto6s277+7/////HBNZrmzyxpx/4wslbmYVgiommmXgdiplvry20+6/////GCNZonw0tox7zxongqaX5lpmmjUnegpr111649//' +
        '///+HCNZnnvyslx40ylfkxhWvlqlouXlYekrw/4489/////zGCNZkmwxvnv34xsseoetclnpnsZabbmk6q046++////4GCNYkj2wznv25unmbicahkoolpVaZalkz12/6/6/////GCMZjlzy' +
        'xqs40ykjekfYlmrsnqafjdum1x6/8///////GCMZik40xss6ytgdkkgQ2lrkpwVmYagnt/588/////7zGCLYhm2zxqt5wogdksaSqpyijbVhYbepu7/8//////75GCMXim4zvou3yoefelWU' +
        'oqziicWiYcip4//5/+//////GCMYjk50xrq3wthdjmeP3jqjkyXmZZilyu6/6/////7xGCLYij90wqq2vtgapncPnjokinZgZYlnt16/z/////80GCLYil42xqq3vveZineQrlokhobhbYqk' +
        '6x//8//////yGCMYik0yxqq4w1gYkhgQgnnrmnXcbXeiuz///6/////3FCLYik10uqp3vyfanfcRdlmtjqXdgZfiuz///7/////yFCLYhkyywrr6z0gYnhfQhnowilYgfackv///9//////0' +
        'FCLYij1wyoq1xyfWiidRdrmsfhZecbbnr8//98/////zFCLXij1yynr0wxgXljfRdnmsgjeefde6s//////////2FDLYijyxynq101kblidTbnksfhYhfeZzq///9/////+3FDLYhi0wwpp2' +
        '32hXjmcVaniqfgWnfpZpnt8//6////92FCLXki1uznr010iXnjbRglquejYndic2u4/+7//////5FDLXii1xxpp37xlXkjfXbmmulhdmjcdjo29+/+////63FDLXjh6v0no0+xkUnheQiijp' +
        'leYieabfnv/36/////66EDKXgh1yzpn550oUneiRfjgqgdYdjaohp52///////2/EDKXgh4xzpo39wqfghdScmftjcYbjalln2+//2////73EDKXghxywom4/4obhjhSfiglibdZgdinp23/' +
        '///////xEDKWgivwvrn4/0objfhPbginmdcdgietyv9+/6/////7EDKWgivxwqm6/vnaedhQdkeikYXbdmbrzy5//////+/0EDKWjiwwwsm7/wkaffhSbkehjcWee3en70//8/9//58vEDKX' +
        'iiwsyqo7/xiXjegRaheehbRcbncj0x2++///////EEKWihxryoo4+xlbkefRekfehbRacfij/1///5////4uEEKXgirrzsp921gdgheWcofffmQblghsv888/7////9rEEKWghuryqq32whY' +
        'kdbWcmffdnQXicir129/+1////8oEEKXfhvrzpq4zyhaphbZbkeedfSYfcls178////////xEEJXfhwr3or2uzgZvhYYfjidgbXYddfv4/7////////xEEJXfhuo3or1t+kZxjbbemfbdXbU' +
        'Zhboz68///////5sEEJXeisq2qr4v0oZkeYbdnddbZZXYieo/69//+////00EEJYdirp0or4y0nckhZcdnedbZXYYifmy+8///////4vEEJXehqo2oq4vznfphbeendcYbTYYefqo/7//1//' +
        '////DEJXdjpvwrq874vihfebgpefbfRjaill089//6/////yDFIbajopxnp5txqkljhitymleiVgcmnn258//9////9vBJLfbkoo7op0nmfVdibdhnglkit1wuuqu/9/6////+zsAXhkdkzv' +
        '4to/r1gilicjvqpsxfjsuuvvv1+/7///9725ANUZXaghuqhotntceojkjuvlmkvlziquqzupw8///xy1',
        'A08JoS6SihqxNzVuBgBtE+cXB7bh1Lfek4qPDFHFV5qMAv4FtKzPficdT6g8OmFu//rM5UpbyZ/ZhktXAUDMT2hPAu5HxO0SkniSpCrHY0Q3QjBXAj9q+fGSeXnY7e7TJyODAv7JzT5ZmrvK' +
        'vRBWh7Y5TiKqOqDqGfXuoFaCWWrNKxK1At7L0V6ZdnyKzVEWjBk6RjKsRiElGCfzyG9BTLrXEtK0Ar6NyS6XReuI8b5MgFdwHjIn8W/c/7b/yX6QORud5uL5Ap5RuM1SMbwvaaxJd0Xq7X5c' +
        '2Qt5gzYLS3zXrZEq76L4Ao6UtL0QOcqrNZwJb3Wq7U3Y3Pv7d0UNM0LV8kKsH+P+Ap7ZuO2UPknq+Z2Og+cw/dAe8R4DZ0JHCyFJ9H6VymQDAq9fzS5iMykp+aBWrCm5DkJj6S/R1rLyXm2L' +
        'wIvPvjiJAt/jAbFrLWkGGnJqAjAdVIVAdKBbzmDoPol/WhrVsAilAuAlEhHtLbFEV5c2NmMuGJ//LP9boSaorsrBTobCfIjsAuBmEmJsAQHCd8h6UtUxFbAiGc6VlKg4p7qEZ1gBiaoiAsBk' +
        'CjJq4D++Y5bzNrQq2eBhGg+NnHe+h/gAR3d8sUjQAtClCmMr4GD2c7d4SxWy7rHvNiWf7TkNg9uCU8eBrGZHAtDmDpOu4IG2h/i/X2e4EwM3TqgqHcvYpS3H1U8ErKb2AtDlDmNtzEJvf+j9' +
        'TzYzAuK1PmYpEeyOja2K2T/MoLo+AsDkBkIstBIfLAi5MmNm3lCrEwIe7Gu9bdsIuGCP0Kq+AsDmBnIvtCMeDAk6MlPn4qFwH2KX7HxBfqrSRCHQ+/u9AuFoBrKyvJOtC/yAgCg8C4XFfsq1' +
        'YrAh6SNdJeDHDBIqAuFnAqLxwIOqBuxDeGkBC6YFfdpyZqDgASPdHZ7A4KNlAtFoAoMwvINn8oykeJjDD7ZGeYlzZnDbFPSeLX769pOeAtFnCmLvrFKm5l3OeCh3E0ZBdNexSh+W6K9d+g1z' +
        '6kGaAtFnClKuqEKm5j4OhHhyEyX/eMbzPi9X0M2f8g4M7gAZAtFnBoJxrHJu6n4WiPl4E6YDebq2YrCcDQckScGE8g+cAtFnApIyqIIw4n5chNnCE8ZFeZt2dtHdHOcnUaF65gfhAtFn/nGx' +
        'mDGr1h3TfEj2DzU8YPpvWl1UzIfbZXECAOi/AsDm+kCud2/euXvFY2ZnCoKwOtEf6QpGiAnXkd7EOKk/ArCl9g+qYt3VpQm4S1Sb+cDg2r0Vr5ZwM6Z7Cu1aMSEKAqCk8g8qVs1UnPj0PzQY' +
        '+b/f2pxRp4XtIHL5Avva02CXArCk8h8rWt3XqUm1SoRd2e9m/l3Hs9ZxIJQ+V2ya0xDYAsCk9i+tWs4WqVm1SlRgvf8qCO6CvAaxHNR7VyEfznKZAsCk9j9tVt5VpTl0RmRhvd6oAP5CuAWw' +
        'IOS5Pe5hlfVWAtCl9l9uZx9ZsVo3RqVo1i/sDd+K2HZ4PWZ5Te0ihuhuAuDm+n9wc0AbuXs6TrXs4lDxIiER9OcALkZ/hw8l5totAtCl+m8va0/bsQp2SpTq0g+rEb9P3MY9PfM1esBg3s6j' +
        'AtBk9j9tYz9ZrSn1OpSoyd7nDY2PzLW6RHO1cn2i0q3cAtBk9j/tYy9YtUo1MpRmya7kDXyPxMV5ONNvVi7j2qDjAtBk9jBuYz/atRo1KnQkzW6fDY1OxLWyJgRtTp7nziDgAuCl9kCxZ1Ad' +
        'uLp4NrSn3Z8gGd8O2LduMgizX1+t4gDcAuDl9kBvZ1AcwPp3MuTo3e9iFd2M0JdzNohNS1P55o8WAuDl+m9wc2DfxLp6LwUs6i/fFb6HAIm3TwkIb5M77x+bAuEl/o3wd4EizOq8OyXw7kAk' +
        'Je+HMMr7XwlIs+bBC1KnAvEl/p0xe4Gi0Vp7MwXw7l+iIeAGTPp7VrlHt9J1DxOtAvElAr2xf5Hk2Xr/LvXw+oAiKgBJaRi+UpqDpzL3R1H5AvElBs5zk8Jo3btEUxb0DuEnNlCQtbmIa0yN' +
        'pGO8d9FFAvFkCs8zm8JpyYuJTzb3EyGpMn+VvgqJizBRUNH5Y6CqAvFkBq9ym7JojXsLP0X4AwFmIo7Wuls0qzJVLMDrOwMuAvEkAp9wl6ImeWoIOzS29sDlDp5Tths3p1NVI5/kItMxAvEk' +
        'Ap9vl7JlhbnGQzQ1+tFnDw7UyPw9C6ST43zlSvdxAuEk/p8vm7KjjerGSyP0ArGnCx8RzOx/H6VR42mlUvdyAvEkAq/wp8LjfevHV0Q1BqImDs/QzSWEK6mS97iqUucyAuDjAqBwp6LfggwG' +
        'RzO0AsFmCjAPtSXFLnuS+Day7vHwAuCjAqBvn4JbigwEMyKv9qCl/i+NoPY9QsxMyDNzV0FqAuCjAqBun2HZjixBIuJq9pDl8j7OmMbzNwyEkAd0iyMmAuCi/qCun2GZlqx+HsIk9nCj6jzQ' +
        'lIbr7u2DnBgm0sIkAuCi/pCtm1FZkww8ErHh6k/h3grNiBZl8h2AkJ5m9xFfAtCh/oCsp2Faixu8GpGd4f9d3doLg7Wh8f67Yk8o5wBXAtCg/oBss3Fdh1v8GoGa1a8b3cpMh5Ug9d+0bmBm' +
        '8sCWAtCg+nAps1Dcdzq4DmDV0T4V0RoJeyLY1j4vEq3GvQnRAsAd6i8hkxAVc0q1GkCUyXvCaE6rAd5IaDaxN2p3pTjKAo8OtIpHcDMal5v4WuLUwf0CeDAq+VzBR/U4R+hwihkoAk5Kk9mB' +
        'x/9X69Q+i8Vazs5He59p8XyGcoWfJ9bqVdspAIbDnlwI3M/T8RQQuDVnUr8DSx+02UuFlghh3+bshaz7',
        'dFvJOZJQMJQNJRScPQkQMfRMaRISPKJRIJVIJZMUaIMcJJeKSgPhfMffKUhIWjLcjLjjLnjKahKchLjgNrhN1iM2jKsiLthKuhMnhLmfMqgLrhLrhMqhNnhKrhNlgKkgKheLieLeeJdeJcfK' +
        'gfOfgOggQefNhgMjgLkgJmhJlgJkgMfgQefQjdVzXV0KdJAr',
        'bRJPSJDSJATKATKAULAULAVLAVMAVMAWMAWMAWMAVMAVMAVNCWNKWORWOXWOcVOgVPiVQkVQkVRkWRjWRhWRfWReWRcWSbWRaWRaVRaVRYVQTVRPVRLWRHWQEWPAXOAYOAZPAZQAZRAaTAaV' +
        'CbXJbXPcXUcYUcYTdZQdaPdaNdbLecJedIedIfdJfdLfeOgeTgeZgeegeggdhgdggcggcggbffcdgbZgaWhaVhaVhZWiZWiZXiZYiaZibbidcieeidfidiidkiemifoifpifoidlichicdhc' +
        'bhcagebhechfdhgehffgghhgjgimhjohjqhkshjvhiyhj1hi1ii1ii1ih2ii3ii1ijxiivhjthjthjthjuhjthjthjthjthjvhkvhjuhjrhjohjmhjlgjlgjngjpfjqgjqgirgisggtggtgg' +
        'shgrghshhshgshgshgrhgrhgrhgqhgphgohgogfpgfshfthgshgphgmgflgelgdmgenggmghlgikgiifhifhifgkfhkfgkfhjfhgfhefhefhefgeffefgefgdfgdfhdficfidfhgfiigiifi' +
        'hgifgjfgjfglggmhgmhgnhgnggmfgnegnegnegnfgnggmggmhhmigmigljgljgkjhkkgkkgklhimhimhimhingingingimhimhimgimgilgilgjkgjjgjhgkggkfgkfgkefkffkffkgfjhei' +
        'kegndfrcevbdzab2ZZ3XX2VV0TUvQToNSWKRDHR',
      ),
      register(270.0,
        'Ajw8/5qnnrz35ou/+7/+zyAal/zxurbiq/4wr4///9y4Abl/yupkaisxyux1///8w/Ael/ywplZgovpr+35//6//Aen7xupealpunq//8//7+/Adm6zurhZkptlv//2//9/5Afl+yznhedq3' +
        'qu//8//685Ahl/x6nloZvqlu/36//+11Ahl/x4pmqZtslr9z3//9/2Agl/y1tqffuzux+1x//839Ail/u5pljXtxoy9x9///63Aoj/t0nmXXuoymz3w//7w/Axi/q1kfSZnoqhzt9//495Ap' +
        'i+ovhbRTgjggzt8///5/Afj3qvhdQSjepX1rx/62y/Adk1pthbPRgdoVviy57vy8AbkvrqjYPPpkfRnhy08ux+AalvqrjZORjjdRkfzy7s06AZlvotiYOTdkYPjex1/ux6AYktpskXOTmnXP' +
        'kgt05tv2BYktotkVOTi1UOieu06sv1BXksqqlUPQkhWPjst06yv7BXlrqqkSOPgfTMhtsz2yu3BXkrpslSORhgRMhqsy2zx7BWnqpskRPReeQNgmqv02xyBVoqprjQPOYbQNfmqx20wtBWoq' +
        'pwkPQPYbPNfirv32swBVpqqyhPQLVaQQffsy/usrBVopqygPQJTbRVifu10s1uBUmqrxgPQIQcTbffwywt3vBVmostfOPIQgWYef3s0t80CVmovpgPPIQ1QTcjuryvqyCVnnzngPNIRhLYgk' +
        'ttwxt1BTkpskjUKKXcNUihrxsssyBTkosjlTKMYYMXieuypvqrBSjnqjwRKRSbVNajovuxquBSjmqkqQLRQaUKdvmxwt0xBSjkqlgRMLRTPRrlpyrylsBRiismcXNKVQaTpnzxptgwCRjhsn' +
        'cfMJXRVLnnx0utovBRiftnfaMNSTRLphs3svjvBRhdrmiXNPPXKViot9ryi3CShdqkvXSKQvJQhy+/zxpvCShelmiVVIRXNKhm1/z0pxCShelogbVIUSOLrk0605nwBQfehscZPMRUQOdhx+' +
        '/xt0BRgfj0cXLORSPUdlr63vrxBRfhhrbUKWRSNUbrp1z4r5BSfiinbRKUUUPOdqt0x/qzBTfjkidONOXUONin4y1zxxBTfkjigONLZVSLws/091/zCTgmjhjONKZWRJiyy586v6CUgnkgjO' +
        'OJdXSLi5v93/u6BTfokfiPPJkXSNk/y/4/y5CTgpjgkQPIgWSMi+w/142+CTgqjhkRPIdXRLg01/3y5/CTfqjhjRQJbYQLg0y/1z5/CTfqjhiRPJcYRMg20/2x7+BTfqjihRPJdaSNj74/9y' +
        '/7BTeqkigRQKfbUNh27/9y/9BScrkhiPUMhcVQk21/zx/9APc1inlVkVgcbmo/x/+/7/APmrtlsTlStvhg+vy137y/AUavsstWqXmxuglwqu/y7/',
        'AEe/4+j3wUYsfLWQZmTg1KACf03BgtvWasPXUPshOgyJABgx4Ekvvadt+cRR3iLZr9ADjb9OyPBmv6+ySa5gHTu6AGmYBa/VL15OfG+eIc8JBGAGmVBaAUM35NeD/gHa+MDKAFkVAZ9RKw1k' +
        'K9A0DtVnGRAEkbAZ9QOv2mE7PzJrVj4MAEliBX+SOy4pG7X0KlbmyNAEnlFZFaP6+FUGLKRScztqAEpdJkJhv7A/ZhqH9/dJdvADrVNtNoy7pCion236OfgoAKsWP3Ss2GlLzmhuwmOsgnAY' +
        'sYR7Xu5QlS2odsVsR0SzAYsUS6bv9TrW+rj3QwX8S3AWsSS3as8QrWLpm4MrT5JyAUsRRzYm6MobSqn6HnP1/kAUsTR0Zo8OreXtq+HpR4CkAUsUS1Zq8QreZusAHqT7FmATsUS0Xq7Pqmau' +
        'sBGpS8GhATsURzWp7OnvausCEoS8HiASsURyTn5KS1buqBClQ8HjASsVSySp6LT6fys9FmR9JpASsWTySq7KV9hzs4GlR6KlASsWUxSr7LWAj2u2GlS2JgAStXUxRs6LVDk4w0HoTvIeASvZ' +
        'UySu7LYGm7xzKpVsMfASxZUxRv5LaHm+wyNnLqQeARzaUsRw4NcJnCuzOjGsSeARzbVlSy3PeNnRs1NhIuIcARzbVfTy1QgPear1CiFt9cARzbTfTyzRgKYhry7k/r/dAQ0bQiVzzUi0brtw' +
        'BmBoEeAQ2aLoVyzXi3jyxzFoFpFbAQ3bJqZx1ag8qZt3GpLtDdAP3ZJreu0Va4rat2AkHhBVAP2YLs8v1Nc0TfyxEjDi3TAO1WNsAxzIdyVj0mGfAaxSAO0WQrEzxJc0WMbnGeAWzSAO1WXq' +
        'J8xLW6FQcP/jBazWAO2XcmMJzLU/JUTSCqCdyYAO1YijPQ0HVCMTSVEsDYyTAO1ZniIVzFW4PMVR8YBYyPAO1apm+XuHXuQPcIrLCZvQAO1bsp9YjLXwQSgKqMINwQAO0but+UiOTyMTGOgT' +
        'KNzOAO1cx+BNmVY1MTOUlk1XufAO2czIEModc2NKSUou6dwIAO2d1MHKpwe3PHWRs3EX0MAO2d2OMJq3f2QFYSt/HPxOAN1d3POLq7e1NGRReBNRnOAN2d3SQPs+i2MKNRgDfXgOAN2d4UUS' +
        'uBn4PNQVlKonnXAN3e5VWVwDt5QOSYrTw6rXAN3d6WWYyDA3NOS3wUy5qTAN3d6WWZzDE2LOR205z4lQAM3d5WWZyCE1KNQ31303kPAM3c5VWYyAF0ILO301y3kSAM2b4TVVv9FwFIM2w0v0' +
        'jRAK0Z0OROq2Ap9BFvputtmMAIvVsGHCgoxVsx5j5UEV1iAFoViA8ybdLBTqgjsCHS8mADZkeR1dQXN+Jbf+pJ/i9JA3QcoR6YYHUDEVq+lULvEI',
        'VARMEMRJHfMIsNGvLFqLEkLEgKEhKEnNElREmVEnZEgaGfdIYeHcfNefLZiMdjPYkKYmLbmQdmRbmQgmMflPemSemSjmHjnIjoJbjVgjNdhTdiVchUbgRegUjfIleHlgMjhLmgGgbOjcHhbN' +
        'icKmeEkfGifMigLjfHheNfeQgeQgeNhdLicKhYMdLSIAXIAX',
        'WBASEANGAMJAMLANNAOOAQPASQAURAYSAbSAfSAjTAmTApTArTAuTAvTAvTAvTAvSAtSAsSAqSAoSAnSAlSAkSAjSAiSAhSAgSAeRAeRAfRAhSAiSAkSAmTAnTAoUAnVAmWAlWBlXBlYBlYC' +
        'mZEnaFpaGpbInbKkcMicMhcNgcNfdPfdPfeQfeReeSceTZfUYfUYfVYfVZgVcgWefVegWffWegXcgXagYZhYahYbiYciXdiYcjZbjaajaZjZYjaZkbakcZkdYkdYkdakdbkdbkeckfdkfdkf' +
        'dkfckfbkebkfbkfblfckfekfgkfgkffkffkffkffkgekgekgekgckhbkickiekhgkhikgjkhjkhikiiljiljjlkjllklmklmjlnhkmdklajkbjjcjjeijfijgiigiifihehhdhhdhidhjehk' +
        'dhkchjbhjbhichichhchgchgbhgcggchidgjegkgglhgligljgkkgjkfjkfjlfjmfknglngmlhnkhojhpjhpjhqlhqmhqmhpmholgnkfmiekgdihdgidgjdgjdfjdfjdfidfhdggdghdghdh' +
        'iehjeikeileimfimfjlfjlfkkglkgmjgnignigoigojgnjgnigmigligkigkjgkjfkifkhflhflhflhfkgflfflfflfflfflgfkgfkgfkgekgfkhfjhejhejheiheiiehidhidgicfhcehbd' +
        'hacgZbgXafWZdUXaSVVQTONQHKOAHNAEMABNAAO',
      ),
      register(358.6,
        'Aixukqgpv2t3s66tAZypgYXXrefv008sAa7sjVYaskou537vAc4ykWbdslvz247xAc5zmWcfwm3y425yAc/vmWZdzmux526vAc6vlWZcxjqy645rAc/xlXafwpqy+09uAc41mYbh4qq2/z/x' +
        'Ac3vjZZb1gl2818yAd7tkYYaydn96/4rAf5ujYYazdo+///sAf4ujZWbzcs/69+vAe2thWVc2br838+xAe+siVUb1Zm567/zAe/siVUZyZm54792Ae/siUUauYm52960Ad/qjTVYpYi5z+10' +
        'Ac/pjSTVrZi9282wAc6qgRSVnZf2x/zuAc/qiRSVoZezy70tAc9phQTWmZf0060rAb7qgPTVmZe205ypAb7phPVUoZf3330tAc/pgOWVoZh3330rAc8pgOVUmbh5250tAa7nhNVUkdi634zr' +
        'Aa+nhNSTgfj3470sAb/ngNTThgj55+2wAb/ofMTUgej2281tAc7nfMSUfci0z93wAc6oeMRTcZh0y/5yAc9oeMSUdYhzx/60Ba2ngMRUeWexw//0Ab3neLTVdVexy//0AaynfMSUcVauu++y' +
        'BaxlgLTTdWZtt88vAaylgLTUeXZts57vAawlgLUVeYavs96wAbxkgMWWgZbwt96xAaukhNZWjgbvu/8zAavkhOaXjocuu/6xAZtjjPbZkfevx/3vAZtjmPcagZky0/1tAarjoRbYhVktw/zn' +
        'AarjtQaVeRjst9ynAYohmPVRbOdps/22BZoijPSQdObov/z2AbmjjRUTgTft6/uoAamkhTTWikkxx4vkAZlkeRRXaSkwu1y5AajkeXRaXPfyu1zoAahigaRXWQjy9/wlAZgglbUTXfmr29xn' +
        'AYfhqZRUaRZr36/pAXdjlRPWfQWvz/7rAWdjlPPWjQY5v+/tAXdkjPQXlPa6t//wAXdliORXmQb6s/7xAadmhPTXmUf4u/6vAbdriVYYlVp3z8+3AXduhfhedgp////zARhmtgapit23+//8' +
        'AVhpqrck5o/8/2/u',
        'AGpFo36CrB/1u72FAFrCr56DuB+zE4zEAHuBu87HxE6pAj17AHvAu98JyK1n9h3yAGwAu9+LyL0o+i3vAFr/t9+NyI3qDj41AFp/t8+OyH3sFk55AGn9r8/NxGvq+f3xAFf9q5+KuHqn5b0q' +
        'AGeAs5BLsLzr9f8lAHdEv9HQwR9yRfHWAIbIzBMV0WE8blPdAJcM1FPZ2aLBlockAKeO2GPb6cPCbocmALfQ4HQdGeSGYscmALXS5JRfKgVKYuciAMRU6LSgQiZOXwbkANVV7LRgUjaOS1Zp' +
        'AMQV6LQeakZMP2YrAMMW7MQfYkbPQ5aoAMKY8ORiYmdUS/dsANEY+PSibnfXUAfuANGZAPSjfpgXVCfwAOJbCQVkjsjaaIk2AOFcCQVlntkacJn3AOCbCPWjqujZYJl2AOHbCPYjwxkXXMm6' +
        'AOecCPZlz2iTUOn8AOqbBPWlz7gRRMl6ANsa/OUjy8cPOHj1AMra9MUhy9XMKFgyALqZ8LUgy/TJI/ftALpY9LVgzBSKI5fnALrY+LVg1DSKI2ekALrY9KWg2ERIG1XgAKqY9JWg2FRHFyCe' +
        'AKrY/KXh5IUKH0DfAKrY/LXi8KWNK4FiAKqY+KVg8KWPL1GgAKrY+KVg/LXPN1HgAKsYAKWgCMZQP5EfAKsZBKWhIEcSR7CcAKsZAITeQ2dROv/aAKsY/GOZY1aMFi+ZAJtY/FLWf0WHBm+Z' +
        'AIsX5BFRizME+k6XAHqXv+BPj1HD8fyWAGpXs+ARm5KH8ZsGAGpXqBCUp8QN5dvGAEoWq+AUavXVvcuGADlWq8+RXmnlvdq/ADkVs++NYqyzzkn3ACkVt69Iat0U1bl5ACkWuw8JfqjcgWo6' +
        'ABkYnq8Kifmibbn2ABkagn9IifrnThdzABkceo+GjfuxSmb0ABkdeoAGmewAToh3ABkddoCHrexJWkp6ACledmFHvgygaOu9AClcbhGGri0ibE5DA/kSVV+6hcyicAFQA5mMSH1zkQtlr8KT' +
        'AulEbI9B/nolsDQ5',
        '3AQyIKwMEvOEuPEsPEsQErPEoOElPFjSGkVGlXGhYGjYHlbHlcHjbIeaGhbHjeJjeJheIjeJkhJigIgfIefGggIiiJhjJfiIhkKfjIgkKejHciFeiHdkHflHckFdkFcjEbhEfjGekIbgFchH' +
        'hkKfhHdfGfgIeeHfcGdbGaZEaYEbYFfZJlbKteHzXH0AJoAL',
        '7EY4HY0KYzMXyOXyPXxRXwSWwTWvTWvTWvUWvUVuUVuUVuVUuVUtVUtVVtVVtVVsVVsVVsVUsVUsVUsVUrVUrVUqVUqVUpVUoVTnUTmUUlVUlVVlWVlXVkXVjXWjXWjYWkYWkZWlZWlaWmaW' +
        'lbWkbXjbXibYibYhbZhbZibZjcZkcaldaldaldaldblealeblebkebjebjecjeciechddfddedeecefdefdfhdfiefkefkefjffiffiffjffjffiffhffhfghfgifgifgjfgjggkgglhglhg' +
        'khgjhgjhgihgihghgghghgghgghgghfghegiegifgjggjghjghighihhihijiijiijiijiijhijgikfikfilfilgilhilhjlhjlgjlgjlfjlfjmgjmhjlhjmgjmgjmfjmejmejmdimdimcim' +
        'cincimdimdimeimeimejldjldjlejkejkekkfkjfkiekidkhcjgcjfcjfdjedjedjddjdcjcciccibbibbibbicdiceicfidfjdgjegjffjgejidikcimbhobhpbgpbgqbhqchqehpgiohim' +
        'hjkhjhhifgiefifdhfdhhdgidgjegkegkfglfgmegmegleflefkffiffhfeffeefeefdgediddkcdmbcobcobboaboaboaboabobbobbobbnbbncbndcmecmfclgckidjjdildhnegpefrde' +
        'tdcvcbxcaybZzZY1YX1WW1TW0QVxMUuITrETpAT',
      ),
    ],
    [ // o
      register(133.4,
        'DIGRXas8yy+//78/996s7//7/18/7/69/46/////////HGDROcu8/4///////43t///7/v1/////////////////HFERNZu71z///////55r///6/s098///////////////HFERMYu5z0/9' +
        '/////65t7/659r2/3///////////////HFERNZw3z1///////84v//81+r3/4//7////////////IFERNYv1z4//7////83w+7/1+t0+38/8////////////IFERNXx1x2//7////92w+6/3' +
        '9s1/16+7+///////////IEERNYy135//6////802/8/y+v29249/////////////JEEWObu23///6///95z0//52yw6x07+7////////////KEDlQgq/2+//////69sv/4zztu4w9//56///' +
        '////////KEDdQYr86////////+vu+55z4tz32/9/////////////LFDYSX16/+///9//562r/37z3ty6x///////////////MEDbSXw6////////+90x/8808uxz5////+//////////MEDd' +
        'RXr68+///+///6wv9/+44x461///////////////NEDbTdo637//////5zpw/16uvt468///9///////////MEDcTao7y/////+/62ut952x5xx04////8//////////MEDaRbn/07///+//' +
        '59uu062w/v021/9//5/8////////MEDcRZp/26//////6+vr1662v3v109///76/////////MEDZRdp748//////82wv330w14t54///+8z/////////MEDaQcp92///////+5uu2535u6q0' +
        '/+////5/////////MEDZQep64///////+zts5452u5t4//////6/////////MEDbPeq+5//////+/0uv5/6zy8wz//////1/////////LFDhObq96//////7/2zx7357v8yx78////2/////' +
        '////MEDfPep619/////+/2r51853w/yx////9/3/////////LFDjPcr55//////8/1p5176v246z////5/0/////////LFDiPZt844/9///79yn5029yz300/////517////////LFDfPWt9' +
        '58/////78zp051/1v4y49+//////////////KFDePVv/72/////743mu6z1/t3x5++///+29////////LFDhPVs/54/////447mw/10/q323//////45////////LFCiPXr+56/////456lw' +
        '/10/ty87//////5/////////LFCgPXr/24/////424m4/2y/ux93//////1/////////LFCaPUr/41/////59ysv70wzyt//////172/////////KFCZPUr/40/////75wwv730w7p1/////' +
        '//7/8///////KGCZOUt+2y/9//981uvy12vyzuv/////+40/////////KGCXOUs6zw+9////1wxz22vswzw///////4////////+KGCWPTq2xx+8///91tuz63xsvzw+/////+z6///////+' +
        'LHCWPSwywx97///80tsxzzsruxr////9//3/////////KHCUPRtyyv95///92ys25ytsr0t9//////81////////KHCTPQrv1u88///+4vk081wuwvy9//////+/////////KHCUPRuw3v97' +
        '////5xmz/3wvvv1///////7/////////KHCUORuy4v77///+1xq0+4tuy03//////+w+///////+KHCUOStw2v389///0wrz47ssu1x8//////0/////////KHCTORuu2v278///1tqx2/qn' +
        'ryy4//////27////////KHCTOQts2v2/////4uo003snnv33//////67///////4JHCWNSvs3v2/////3qy147ulqy18////9/33////////JHCUNQts3v28////5pq3225pmqz4//////9/' +
        '////////JHCYORts5w4/////6nu2016spz4/////////////////JHCXPPqo6x5////++rr7x0xtsy3+////////////////JHCYOPrq4z4//////su5yxw2t28/////////////////JGCZ' +
        'OPrp1z4////99ss13ys0uv88////////////////JGDZOOsr224////+2vs440rx0x47////////////////IGDZPOqpz36/////11s340qs0w93////////////////IGDZPNopz49////+' +
        '05s11wnvyy54////////////////IGDYQNnox5//////03r35zrpzx80///////4////////IGDZPNppy5+////+1+v02yppvz91////////////////IGDYQNrox7//////02w13yrnx1/4' +
        '////////////////IGDYPNtqy+9////7y1vz3yqpw3//////////////////IGDYQNsox6+/////04y432spv5/++///9///////////IGDZPNspx///////04z13xqny3/7////////////' +
        '////IHDbPNnpw8//////0/z31zrmv176////////////////HHCcSUeuu58//////x2x+0ymr742////8///////////CKGUXoeZw1///2//y/zz//96v/968//95z//3///////AYLdjged' +
        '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' +
        'kQXwT0Qd7RzBUJw7mHq7ODwoDXsNA4FeDTYGdsHdDTrNoxdzV0Tg+X3IeGZIcBr7CJ0q2Y0OA4FeDTYFetKdILlPq4d0W2Ug9W0Je8eDZAr7F+iNza3TA3FfDSXGfuLgIJqPq8e1Y4Wh+X0L' +
        'e4fFVItJELaWwX4TA3FfCRXFeuLfGO1Oq8d1Y3Vf9WzHdxY2FPHV5MqbyV1OA3FfCRWFfvMfGW6PrAe1Y2Ue9XxJgxFuDIWT4RrX3S1PA3EeBRXFdvKfFX3On7ZvTzRc4TrHcmi5L+Z3ANKY' +
        'yJ2OA3EcCTbFbvLf+W8MlpWnPvOXtOjCVhpHzzB0/FFSsH/IA3FRCXehZuMewZ+ImkRgJoJUfFbzHarLzw+a2FxNc8H0A3FIFYfkzYcd4Y+TyZUdBkKUhTL82bk+Sq1Z1k/NP51SAz7GG0jm' +
        '15XMxiORoVYbCpV2cVDOtZo7GpqGvl/E9Ns6Agp8N4Er58JLgeQHe3LWgog9TSDOqWtC97r/6l9F5Wl/',
        'JArJGaJHIJGHJGGJGHKGHSHNeKLoOHTPILXGYaGYcInfEifFeeEZfFhfFhfFifFeeEZfFegEifGgfEefEafGagGdgFigFdhFehEgiGjiHoiFskGkkGdiEfiEkiGkiGhiFfiEljFijHniFmjE' +
        'miElhFlhFkhFjgGcfFfgEgfEgfFhfGhfGhgIeeTXLcJAtJAl',
        'AHdAJdALdAMeANeAOeAOeAPeAPfAPfAPfAPeAPeBPeCPeDPeDPeEPeFPfGPfGPfHPfIPfJPeKPeLPeNPeQQeSQeVReZRebReeSelTfpUeqUfoUejUfdUfYVfTWfOXfKYeJZfLafPbfTbfWcf' +
        'YcfYdfXdfWefYefdefiffmffnffmgfkgfjffhffgfffffeffeffdffbffZffZffbffdgffgfhgfhgfhgfhffhffhfghffiffifgiffhffgffeffcffbffZfgZggZggbgfcggeggghghhgigg' +
        'iggigghggggggggggggfffggeggdggcggbggaggaggZggZggaggcggdggdggdggfgghggihgigggggdhgchgdhgehgfhgfhgehgdhgdhhfhhghhghhghhghhjhhmihnihoihoihpihqjhsjh' +
        'rjhqjhojimjikjhjjihiifihdiicihcihdihfihhihhihiihkihmihnihmihkihjihiiiiiihiigiigiifiieiieiigiijiiliimiiliijiiiiiiiijiiliiniioiiojiniimiimiimiimii' +
        'miimiilhhlhhlhhkhhkhhkhhkhilhhkhhkhhjhhjhikhikhijhiigifgidghbghcgidghegifghggiggiggiggiggiggiggiggiggiggihgihghhghhgihgihgihgihghhghhghgghffhfeg' +
        'edgdcgbbfZZfXYeUWdPTcIPbBLZAIYAEWACWAAW',
      ),
      register(266.8,
        'EGEjptptv5pywl0+//////EFGkktmnruiypox6//////EEGmiunlsojski2/9////5EGFmkspmwplvip/+8/////DFGoo1ptvrswogw9+6///vDELlows6x4l04ly249///7CFMnmwuyw3nw' +
        'tk/4v9///zDFJontuuyrpw2t71z/////DFImosxvzotvnlz14/////DEIkqrwsymtypmxtv5////EEHkoryqwjvyjivv73////EEGjmpvmwhyzghx1w3////FEGlkpujwgxtdf0ru5////FE' +
        'Flkpxhthwsdfypr8////GFElhptfvhpqegzor/////HFDjcq5dokwpcfvp41////HFDkcpvdrglmffqm5++///IFDlbq0fpfroeero17////JFDkasvhpfkngcnl4/////KFCkbtxjpdmqfe' +
        'ppz/////KFChbvwkpdlqlcmu//////LGCfcuwmoblohejz5/////LGCfdvvloalmgejx2/////MGCedtvlpalleglty/////MGCbdvynqenrjfntz/////NHBZeuzkpepmeiptw+///+NHBb' +
        'evwlrfppikrxz/////MGCbcxukqenphjrvz/////MGCbayulqfnpken00/////MGBebwvkqemnflpw0/////NGCebzulpcmnejnw0///87NGBbcytkoclpgkmry+///7MHBbdyvkqdmpfnpq' +
        '0/////MGCcaytloamsgkow0///+/MHBbbxtlpcmrgppu0/////MHBaaxtkoajqijmuy///7/MHBbbwrjoZknfuqrz///59NHBabxqkoXkqiwko0/////NGCYbwolnWjrmsfp0/////NGCYbv' +
        'plnVjmtnfp1///++NHBZbxnmpVkrigbp2/////NGBacvonqVkpfgep1///6/NGCbbwooqVkpbeeq1///5+NGCdbuonrVmkYbeux/////NGCcbsootWomWghuw///3/OGBbcsppxXrmWmjvx/' +
        '//2/OHBcbspnuYribwuty///+/OHBZcrsorbpidoxr2///47OHBYcrtnqfnkpfls6///37OIBXcsvlqikmfblx5///8/OHBVdtvlpijlbcp/4///95OHBSctunqhkjaip+5///43OHBQdxto' +
        'qdngokk2////75OGCOeyqsrbpeZZfv////98OGCNfvryrdneWXhx/////9OFDLg0q4pdngTWhp/////0OFDLh0q0odlgSVio////94NFDLi0rxoekiSWjm////98NFDLi5rupfliSVjm////' +
        '+2NFDLi1rsrgmkTXkq/////9NGCMhxsuvjomWelr/////6MGCNgttz1osoYjtr//////JGDNiqyyw10wiu29////74DENOky/p0vt2fw229///49',
        'ATOaIKl/tz35Yrc8QAwjAMATNbIMlBu13Edxe8Y/zW/HASNdIRmEo13Henh/bBBZ4HASMeGTnFe02GelbVdJZcv3AQLbAQnDfzrCfkTckKmyv2ANJX4Bl6hxazmiJatPix+CAMHY2ElxZtXv' +
        'yLFeuUovFKAOId4Mn2Vwb2dUoryU36EIARJi9Qq7f0fCehxz8YHU+9ASLlASr/l1hFjm159cNjGDAULlDUrCo0lHko23hZHqVJAUKjGVpEnuqHinyYcW/raHAUKiHWpGorxIhnxSZVArYHAW' +
        'LiKYsIrr5Lio2TbVRoPPAZQjQcxN10CWtz+glSXUVIAdUmUf4R/GLi9EdxpOcVO8AeWlUh5S/KNjBIb02QZdJnAeWmTi6SCKOlFNc0DTZtFcAdWiRi5R/KOkFMaxANSr8NAdWhPj4Q9HLjDL' +
        'Yu+LXoDMAdVeNi3P5BJgAIVs8AfzHUAdVfMj3Q49Ki/HUq79h0GVAdWgNj3S58KlBIUq48e4FVAeXiOk3U7+LoFMZv6Bd4EVAeYjPk3W8/MpJQez8Lf3GZAfZkSj4X+ANrMVk3/PpAQhAeZk' +
        'Rj4XACOtNWm6BSqLToAeZjRk4XBFPtOWl8ARnJVtAeYiRk5XDIRtOVl+BQkIVrAeYjSm8YGMTzRYp/JboNdzAfZlSq8aJOV2Tbt/ObtMfzAealTq7aHOV3Tas9LZlJauAealTp6ZFMT3TYq9' +
        'Iai1SqAfbmUs9bINX6WZr+LZl7WrAfcnVt+dJOa8Zbr+NarBauAgdoXt/eKPb9bdq8ObzEdxAgdpYt/fKPbCbbo7Qc3JhzAfcpWs+dHLZCYPg1JSxGewAfcpVr9cEGZCY/dwDHrFZtAecqVq' +
        '9bDFaEc8cvBEqJYrAecqWp/bEHaL3+ex/EsKXqAecrVoAbFKbO6AhzAGtKYpAecrWoCbHOdZAGl3CItMZpAferXnFbKRhkJNs+FPwQktAfesXoIbMTkpQSyAJW1TrxAffsXpJaLUluUV2+MZ' +
        '1VpvAfgsYqLaGXkyY/7+Qb4YluAfhrYqLaEWi2c+mASb6TjvAfhpXpJZDTf2SCrCOY2OitAeioXpHZCOg1IHxFHU0LioAejoXpEaDKizLL7IHSzFekAeknYpCbEHlyNNHzJQyEckAdlnZnAc' +
        'CGixF+N6LJtBbhAdlnalAc+Gcx27QCWGq+acAclmcjAb8FXy18QGpFo5WWAclmdhCM5FUx4+QLsCpzNSAclmefDG5FSy5AQNtApxKRAclmgcEF5FRy7BQOsCgtJQAcmnhdEF6GSz9DRQvCRp' +
        'KPAdmokjGF+JW4AGVXzDPtTYAenpnoJFFOdAGLbp5axvgtAenppsMHKSkHMRetIhsekyAdoqswPOtUrOSZesGkkwSgAbltt1QOqooO+vqcPuUwSl',
        'IAXIAORAKUAJPAJJAIPAKdAIoAJlAGoAJjAFiAEiAFhAFoCKcEEiHEcKFfPEbSFdWEgYEfZEfcFldHgeEdfEZhIgiEgiEeiEghEegEcgGbgGhhFegEdhFehFeiEjiGhiEchGjhHliIghEiiF' +
        'hhEgjEgiEhhEggEdeEgeEbbHbbIaaJaYJeYIkYKpUNqGSaAd',
        'AAYBBYCDYEEYGFYJGYLGZOHZQHZSHZTIZUIYUHYUHYSHYRHXPGXNGWLFWJFVJEUJETKETNDTQDTTDTXDTaDTdDUgDUjDUmDVoDVsCWsCWoBWlCWjCXjDXkDYoDYrDYrEYnEZjFYiGZhGZhHZ' +
        'iHZkHZmHalHaiHafHbdIbeJbhKckLcmMdoMdnNdkNefNddNdcOefPehQejQeiQegQedQecRecSedUfeVffVffVfeWfdWfbXfbYfaYfbZfbafdaffagfbfgbggbghcghcggcgfdgedgddgdef' +
        'fegjeglegmfglfgkfgjfgifggfgfggfggfggdggcggahgZhgaigcigeigfiggiggighighiggigfigejgeigeigfiggiggiggiggigehgehgehgfhgehgdhgchgbhgZhgahgbhgcigeigfig' +
        'hihjihjhhhhhehhchhcihcihdiheihfihfiheihcihbihciheiieiifiihjhjjhkihjihiiihiigiieiiciiciidiifiihiijiimiiniiniiliikiijihhhhghhgihgihiigiihjigjigiig' +
        'hihhihgihgjhgjhfjhfihfihgihgihgihgihhihiihihhhhhghhfhhfhheghdgidgifgiggjggjefjdekcekbekbekbekbelbdladladladladladlackackackbckcckdckecjfcjhbjjbj' +
        'kbimainaioZhpYhpWhqVgqTgpRgnPglMffJeZFe',
      ),
      register(353.0,
        'AKgcno1z0tz3//4/HBXaeexxrfj6//86IBWaeevrrhi0//9/IBWbefxurkiz//9/IBUbefwvsmm0////IBUaffvotwp/////JBWaggrjs3z9////KBZaheoiy0+///+/KAZaheok6x48//9/' +
        'JBcajfpm9t3z//8/KAdajdsp4t/z////LAXchcuq1q/3////MAXchbrp7r60////MAebharq/y+/////MAWbhaqm0w//////NATagapjwr74////NASbfapl0w79////OANZdZpgtf13////' +
        'OAOacWojvixw////OBJXZVmeqary+/9/OBISXVmhpcqw+/+/PBIRXTkfobpv7/9/OBITWUlhqbry7/7/OBIUWXojrdqy//7/OBHUXWngqawx+/5/OBHUXWmhpZsv9/5/PBIUYVlhscx0+/4+' +
        'PBIUYUllubu0//48OBJUXUlmwbsz//87OBKUYVmu0dqz///6OBHTXUlkvaww//54OBJUXVmp0bsx//86OBJTYWloxaux//76OBHTXWmkvbzw/+77PBHTXVlkta2u/963PBHTXVljta1u/753' +
        'OBHTXWklub3t/743PBGSXWjipb9t/935PCGSYWihnbzs/933PCGTZXihncxr//45PBHVYXljre0t/97+OBJWZWmmwg1v/4/7PBHVZWkjshxu/6/5PCGTZWjhrhvu///6OBHUZXljujxw///6' +
        'OBHUZXmkyiww/+/8OBIVZXmkzjxw////OBHUYYmiyn10///9OCFRaYiephuz//09OBHSZYmgzkz2/+/7OCGSZYkgylz1//+/OBHUZZni2p5///8/OBGTZZlg3o29//7/OBHUaZmg7q38////' +
        'OBGUbamh4x8+/9//NBHVdbnj548///75NBHVcaol/4////63MBJVdZpp62///664MBJUdZon3////482MBJUeZon17///3/5LBJTeZnl62///3/4LBJUfZpm36///385JCHSuetz1n51+yxz' +
        'FDIfsdeosp1z5//6',
        'ASPnDLCyVjfmxPZsAQPkCMDyVjekp/bqAPNhBMEyTjbgc5QlAOMf/LCwSgZaTyHtANLd+IBmMaVWPv+0ANKa7FBfETOSMtnvAMJY4CBeAOJDMxeoAMHX4BCf/eABQzaVANFY4BFiBj7PZedT' +
        'AOEa7DKnTlAWqZl5APCb7GQsgm+YvZs7AQAc9JZxvs9jyYxFAQ/e9JcyzuIr0I1PAP/d5FZuupSrsGtLAQ/d2Ect0yTznEqOASAf3Hhv7/Uxt+rVATCg3JjxBJb0rDdeAVFi4Lp2LPhFoEWA' +
        'AXIk7Ot5PYsJOqX/AZNk9Qx8TdtKKfZ6AaPj+Px4QcwHGbWsAZPi9Ow0MbuECYQoAZOh9Nx1OcvEFUQqAYNg8Ly2PcvCEPRrAZNh8M15RduCHQVvAZOh9N36SeuBJRWyAZOi9O23QexCMRSy' +
        'AYNi8N10OcyDMOPwAXMi7MzyOaxBJKOtAXMh5JxwOWu+EHOoAXNi6LzxOawAGIRpAXMi6LzxOZxAJIQpAXMh5L0yPYw+IGMnAYNi7N31Pc0DKMNsAYNi7N31Od2DILMtAYNi7N31Oc3CGKNs' +
        'AYOi6N42Pb4CEJPpAZPk8P77SfjGIPVsAZRl+R+/VhkKLVYwAZPl8Q+AVgiKMTWuAXMk6O88RcVGFMOrAXLm6O78RbSGAMPvAXMn7P9/RdYJBOSyAYOn8P+ATfcLARRyAXMn8O+ATeYJ8OQv' +
        'AWLm6M99RaTGxKMqAWKm5L87OXQDuFHiAWMm6L/+QXTEtBGfAXQo8OCETbfMvFHkAWPm6M/9PYXHtFHhAVNk4J95MUSCoA+cAVLj3I73NSP/o29ZAULj2G62FQN4ps6WAUKj2G64AQM5otyO' +
        'AUJj3H77AQQ8psY7AUIj5I7+BQV+uoX5ATGj4H6+NHS6KiWzASFi3F49W/LxLbTuAREi2E28T6ItJWPrARDi3C07NwGrGRMqARDh3B06MuGpENLoAQDg3Ay5LrGi+LJjAOBb3+z2uovVyzHa' +
        'AI7YymCjtq8m2xFe',
        '4AU4JM4WG4XE4YH0ZKuYGpYEnWElVElXEfYIgaHpdEkeFgfHhgGbfJfhJZhIeiLeiKcjLelKajKZjIdjLgjJiiHliEhhIkiFjiGhiIgiJiiHiiHeiLbhKahKghJigGffJdeLfdJidGidGhdI' +
        'acKieHheIkeFidHhbHeZKfXJjVGnVEqTEsTEtSFrSGnIMbAV',
        '/Gc/Kc/Nc/Qc/Sc/Uc/Wc/Xc/Yc/Zc/ac/ac+ac+bc9bc8bc7bc5bc4bc2bc0bcybcxbcvbcubcsbcrbcqbcpbcobcoacnacnacmacmZcmZclZclZclaclaclacjacibcgbcfbcebceccfcc' +
        'hdcjdclecnecpecqecpecneckfcifchgdggdggdggdggdhgdhgdggdegdcgdbgdbgdchdehefheehechfahfZhgZhgaihbiheiggighiggigeihdihdihdigdjgcjgdjgdjgekgekgdjgcjg' +
        'ajhZjhYjhYjhZjhajhbjgcjgdjgejgfjgfjggjggiggighigiigjigkigligligligkigihghhghhhihgjigkigligligkigjighiggihgighigiigiighiggihfihfihgihiigjigjigjig' +
        'iighihgihfiheihcihcihbihbihaihahhahhbhhdhgeiggigghgghgghghhfihfigfhgggggfggfggeggefhdfhdfhefgefgffggfghfghfgifgiegiegiegjegiegiegiegheggfgeehbeh' +
        'aehbeheehgfhifgifgifghfghfghfghfgjfgkfgkfgkfgjfgiegiegiegidghdghdggcgfcgecgebgdbgebgfaggafhafiafjZfkZflZfmZfnZfoZfpYfpYfqYfrYfrYfsYfsYftYftYftXf' +
        'tXftXftXfsWfrVfqUfpTfoSfnQflOfjLefIfbEf',
      ),
    ],
    [ // u
      register(134.2,
        'EHEeaffu2/x68/////571///87+/////////////////EFGiZpo92+15/////7/47//+////////////////////DFIhamh11/07/////6607////5//////////////////EEIgbnfyv266' +
        '9///645z9///+/9/////////////////EDJedsiwrx768///861x//////6/////////////////FCKbhpkxoy3/////4514/////34/////////////////GCMZuj4xw03//47/984////9' +
        '81//////////////////IBNa0iq5/8//+///9/89///76758////////////////JBNavky30+7727//8/43///122167///////////////IBKaunx0rx072++82+559//88569/+//////' +
        '////////ICJXrjs0t3+6/7/83xv/////73381///////////////JBLYtdm/x2+65/8/xyw4///86/691///////////////JBKXqej4x//4589/xxyy///y8+142///////////////KBKW' +
        'rdh5w4+/696+vv6y/975/+159/////8/////////LBKXkfb0u1+/9678us/3//48/+14////////////////LBKXlicwx15///1/qp7+/730678/8///////////////LBJVnhZvy56/4/38' +
        'rn3y/633//34////////////////KBJVmlZrvw////07twz74/z5945048//////////////KBITwgbtu5/+4811zr138628259y////////////////KBITqccvr94/59212lx6/58s+394' +
        '5///////////////KBITpZcwr+3/712y0o083/wz0/+/8/////+/////////JBIUmXdys01+/48y1tuy/40z+/+5//////6/////////KBJTkReys319/865wxx253y838/5//////++////' +
        '////JBJUhRgwn55//75zy48z/zy928//////////////////ICITgRevow6/16420s/z/1z7/588////////////////ICIUiRdspv6//75z2x65/z02/455////////////////ICIUfQhs' +
        'qw66//3z2s22/x0w9/039+//////////////ICIUfPfprt2/7+2yx7528wt53/64////////////////HCITePclvs4/963yzz48/3tz7/52/7//////////////HCITcNekxx4//5651o7/' +
        '//ux3850/6//////////////HCJTdMekwvz+97/7zp+//52u76/07/8/////////////HCJUcMejzy8//+776r0/9/1735+1/+//////////////HCJUcMekvz2/7/798u3//8yy666834//' +
        '////////////HCKUbMgjz22/3/77/y4/58x554458///////////////GDJVaLfgu806+/62+yy876u7458359//////////////GDJVaLfjt5252731300+/8u066205+//////////////' +
        'GDKWaLgis+8//8+4233+/7007/5w7///////////////GDKWZLhiu///7//3v875950z/83419//////////////GDKWYKiir6/95+90u26557zy///36///////////////GDKWYKkmu9+8' +
        '4//2tz8623/z++6045//////////////FDKWaLkmp+7//2+2xv+68z6w//3327//////////////GDKXYJjlp41//4/8vx896251+7374///////////////GDLXYIikp65/6592wz665zv0' +
        '/54/89//////////////GDLXZIhjn06//683wy8/7ys35604/8//////////////GDKXZIikmx1//522vv69/0u09+21+///////////////GDLXZHjmnz3+/5420u6//1t187118///////' +
        '////////GDKXZJlqr46//+/4zt82/yt4762y5///////////////FDKWZJkqq6///750zt54/5r2662z9///////////////FDKWdLlxs648//93yu63/800/4vvw///////////////FDKW' +
        'eMk1w524+7/50y/3//z3/6zyy///////////////EDKWfMj4tx84//442w/6+/6283z0x8//////////////EDKWdMl5y/00/7/3z2/37628/4xw06//////////////EDLVdMk5y501/8/5' +
        '02/2/55+/zxzx///////////////EDLVgRl5xz02/87/z///85z/8030z7//////////////DELVhUi/2520////0w/982w//940p7//////////////DEKWeRk4yzz0/+/50x+875s//5z4' +
        '16//////////////DEKVeQi71/5z///7zw/8/3t+/4y1x7//////////////DELWdRo4utwx////177/21v//50368//////////////DFJZbOp3xz03//4/56//1y3/1zws7///////////' +
        '////DGHgbSk8ty27/76/4//6919+362w8///////////////CJIbiRc/zu93///0z////z///96w9///////////////ANRebaZ/3vy9/++031//60//////////////////////ARZgcqsv' +
        '/12x//3z/3/80//////3//+/78/////////9BIUafcmyipxm4y68zu3/w3/////3y/00wz06/3////4/',
        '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' +
        'LfEoBbbSxOgx5LcJyyVfUVV4nAw7Axzb9XcYoKzdHAW8Kj9p/ajCwNj1+MKFkqbgfYY4qln1Ayzc/ZcbrO1gDBe8Nk3rCiv50Vp+OU5I3ZnnhbVBhkhvAyzc+acjoIzhJCe3Jatp8fnspWm3' +
        'JLlM3KVxvfKQbYhsAxzc9YbnnHzgEFVyGWln3bimmSgyBHl0Q6Wxoj6VUmg9Ax0b7WbkmFxa7IThBTZdxUdnnJYn7FEsQ7cvS1OLL0Y/Aw0Z4SUigCvX4BPd8USMuFUJq4OisBIAM5djRvOH' +
        'FbbmAuzT1KDZZ9mLfpFRddt8hram2MauxAxKT4fXRj4HhiilAsy6qA1IMTg4LoCVmzL3fpqs7Vlx3K1IY1lLRm1JlQ5+AoxzV0w/ZHKPLz/Wky19fYsEBhw078BKdlfInKxYojGZAn2qPlt8' +
        'gxELawrGfxvYhTtF8P+C/8AJcipDvJoWd5PkA2XzLfu4dtFFWbuErZaaaW8+BN4E///Jan08w44/etPk',
        'LGbLHMLFHLFILFKLHNLKOMPJLSILRJLTILYGObGSeEegGtiEojFqjGpjHokIlkGkjGklGtjGliGohHjhGjgHdgFdgFchGfgGegEjhFifHgfGjeGnfGngHmfFeeGkgFohHniGlgFmhFmgFlgG' +
        'ceGZdGZdHfcFhdGgbGXaIdaGfZHoZL1ZL6YL6UN6NP6AYqAp',
        'ANcAOcAPcAPbAPbAPbAPaAOaAOaAOaAOaAOaAPaAPZAOaAOaAPaAPaAQaAQaAQaARaARaCSbFSbHTbKUbLUbMVbMVbMWbLWbLWbGXbAXbAXbAWbAWcAXbAXcAYcAZcCacGbcJbcLccMccNdd' +
        'PddRedSedSfdTfdVgdYgdbgefhdkheqhetheuiesiepieoiepifrjesiesifrifqifpifpifqifsiftifrjfpjfnjfmjfmjfmjfnjfmifljfljfljfmjfljgljgmjgqjgsigtigsigoigmig' +
        'mignhgohgphgohgmhflhglhfkhgkhgkhgjhhjhhihhhghgggeggdghdghdghehifhifhiehidhidhiehifgifgifgiegiegifgiggihghihikhikgikgikgijgiifjgfigfjggihfjhgjhfj' +
        'jgjlfjmgjngjogjpgjrgkqgkogklgklgklgjmgjmgjjfjhfjffiffjifkjgklgllglmgmnhmphnqhnphooinnhoninnhnmhnmhnmhnlhnmhnmgnmhnmgmngmngmnglnglmglmgllgljfkgfj' +
        'dfibfhbfhaehafhZehYehYehafhdfhgehgehgegfegfeggegiegkefkefjdegdddcdadcYccYcbZcbcccdccecceccfccfccgcchccjcdmcdpcdscdvcdycd1be4be7be+be/be/ae/ad/Zc' +
        '/Yc/Xb/Wa/Va/UY/SW/QV/OT/MR/JQ/HP0DQnAQ',
      ),
      register(270.4,
        'Asp7/65///w369/8+//496AZk0//////////////////AaUt7++////3//////////AbTsz/8/6//2//////////AbTr0/8/0//x//////////AbVtw/3/y//0//////////AbVxx/6/x//v' +
        '//////////AcUxz/8/1//v//////////AcVv2/+/1//w//////////AdUy4939z//0//////////AeTuz779y//5//////////AeUv58//w/8y//////////AgT0/2y/v/3t//////////Aj' +
        'U0230/w75q////////9/ApUz06w8u+4n//////////ApUy14w/r86n8/////////AmUtw2x5o53p//////////AhVwr6z6o42p6/////////AhVrt3v2l81l8/////////AiVxq4v0m40n+/' +
        '////////AgVut8w0l52o//////////AgUur+zwl63s//////////AfU0r1zvk7/+//////////AeUwr/0ul7/q8/////////AeTyp/0sm/6m9/////////AdUwq+zrn/0m//////////AcTy' +
        'p6zro0ym6/////////AcT5s82sq0yq5/////////AeS1s/1sryw54/////////AdS/q/4vm01rz/////////AdSxp/1unz0n4/////////AdStp83tm6vn//////////AdSun/9so/tr////' +
        '//////AdRsp//tp9vp8/////////AeRjo7zwn22k///////9//AdRop8x3k9yj//////////AdRop7u5k/uo5//////6//AdSjq+13p+r33//////6//AcRkr83wt1um6/////////AcRq1+' +
        '7ys1vo3//////+/+AdQmw51yo2ts2////////+AcQkz/v3k6snw/////////AcQn4/v0k/sny//////9//AbQl1/v4l9un0/////////AcQsx/w5m2wp1/////////AbPs04x/m09q0/////' +
        '////AbPsy/x4l31r1/////////AbP2tzx4o0vu2/////////AbP1y3x3o3tw1/////////AbP3uyw4q5q34/////////AbQvwxx4s7q+7/////////AbQurw15w+q4//////////AbQsvu22' +
        'w/q2//////////AaSsx014y/r0//////////AbRq2017x9qz//////////AbQr8z13z/r4//////////AbRzw155y/q49/////////AaQqw225y8s39/////////AaRpu005z+r35///////' +
        '//AbQuz226y9s34/////////AbRz/29868x37/////////AYd527/7+92///////////Aca3vz////////////////AwXzsx755/4/////////40',
        'ALkJW//7mUxB61AKUFKXdPAKpEYAW3ufHB+DAAYIkxBoAIs/Z6azIiFDELAv+Pn8NuAIu/Y8d2KcJHOXCl+SkId0AIv/ZHd3IfMKXiRgRcQXcIAIu/WMc2DfNJVnQ2R0SWYRAIt9VIZvAeLJ' +
        'UrEwGqvINVAHt8TKdq/UIMVwLyCaAJLcAHt8TLguBVPOa0c+5hbLOfAIq9VNg6FhTQd9sNypbZVYAIo+VOh6GkSTbZwQrrCUbOAIp/VQr6I8XZbhzOiuDS8RAIsCJSvLQ9bhjqbBo5GN/WAI' +
        'uE5RwKW/fqsuY4s33BAIALvK4RzIfCm1708T16yDCLAWuL3RzNfBny8u/gBPy/gGAasN0PwQeBpw9qzqE9w7cGAbrQzPxJeCoy7vwu/0v+WCAarRxMwHfEo04zuxOEk/U6AarRyNwLgHr28t' +
        'x5YPpCW3AarRyQwKfLs49p4IXAr+ZwAaqQxOxLhOu75o7QWBr6VtAarRwMvMiSz2zl94WZr3PuAZsTzR1OkXJy0f/2Znl6T1AZtSzW1QkcSz1sCjZre5X3AatRzOyRk4W007FyUvf7Y1AZtQ' +
        'wMxQi+Y6y5C9Uze7V1AZtQwJwQfDY+w0/8TtX5MzAYuTwB0RZEaFu1H/YrI0KxAWuMtKxNTDUWsyrBbyGoGoAWv5rHyLUDSauSz7JlJk6gAXvzsGzMUDRatOxq6fEgzWAYvttHwOT+TXig2a' +
        '6cBcNPAYvsvLqST7WUmiye/lCccQAZwtwIrVU/XXof+nDnCefTAYwuwLsUVBPafU/+El/ceTAYw0yQwIYFSfnW9mQlAatWAYv3zTvDa4UbrcHkCj6YsXAXv4yVpEW3UTqdFjET1XlVAXv90Y' +
        'nLO/WWpf2g+duXrWAWw/0XlSLCUTkhwXzeuU3UAUw/zXiXKESOjbpTyxtKoNATvAxgneM2UPkQoW193HjKASw/ogrkMrUQiQmG4+KHeJARw/icrkLrTPeTnAt/KEVIAQv+gerqJqSOZV+5UD' +
        'MCN+APw8dip1Io1LVQ30V8Oh9zAOw9akp3Fn0JRVIqVt6eDoAMv7Ygo3BmyFPUGiLo3ZRhALvbcin39mvCPu+f4zdSQlAJuYZlnv3fqwNhyYnJdHRyAHsVWimtwakhKtcYeOgDPqAGsVVejt' +
        'oUfaFuaWaSmCAXAFrWTgjrlOcXBnaIUUwP4NAFrUSeiriLaV5lYETUIY9LAFrSScfpjLaX4hX0OEOw2GAFqRPacnjJYW3dUxGIElz2AEqSLYZkgFVSwWRzGX7gy4ACqTIWajfJUTtXRvHy6b' +
        '6bABrRKXaleRWXseU0i9EZDbAArKHTYjeSRXqfd5w6GUz+A+qBtN2OwxtduOjx10IGy4A8OoYA7/A7r41Lpe7QNMV0A6NwToYm++7Xj8wVqKOMPx',
        '4AUpNNedJYfEYfEYdEUbEPcEQdEfdEodEjfEhhEciEXkEblEklEilEckEilEflEglEekEdlEdmEflEZlEXlEflEZkEdjEgjEdhEchGggEfgEfgElfEgeEidEmeEidEjdEidEjdEjdEhcEidE' +
        'gcElbEiaEjYEmZEkXEoYEraEqaEoYEqWFxYF4bF4ZH4JJ4AP',
        '/Gf7Mf0QfvTfpWfmYfiafgbfedfcefaffZffYffXgfXgfXffYffYffYffYffXffXefWefVefTefSefRefQefPefPefPeePffPffSffWffafffffkegnegofgofgmffkgfjggiggigghhgghg' +
        'hhgjhgjifhifcifXjfVjfWjfWkfXkfYkfakfbkfckfekfhkfjkfkkfjkfikfhkfgkfekfckfckfdkfekfgkfikfjkfikfgkffkfekfekfekfgkfikfikfhkfekfckfckfckfckfckfdkfdkf' +
        'dlfdlgdlgekfekgekgckgakgZkfYkgWkfWkfXkgakfdkgfkgfkgdkgbkgZkgYjgZjgbjgcjgdjgdjgejgfjgfjgfjgeigdigcigcigcigbhgchgdhgehgghgghhghhfhhfhhfhhehheghegg' +
        'fgggggiggkgglgglggkggigggfgffhffggfghfhjfhkfhlfhmfhlfhkfhjfhifhhfhifhjfhiehhehgehgehhfhifhiehjfhjfhjfhjfhjfhjfhjfhiehiehhehhehhehhehiehiehiehheh' +
        'gehgdhhdhjdhldhldhkdhidhichichichjchjchlchmchmchmchlchlbhlbhkbgkbgkbglbgnbhpchqchrdhrdhrdgqcgqcgqchpcgpcgocgobgobgobgpbgqbhrbhtbhvbhxchzch1ch4ch' +
        '5ch7cg8cg9bg+ag/Zg/Xg/Vg/Tg/Rf/Of/Jf/Eg',
      ),
      register(355.8,
        'Ap425/v61///7//1AVhp4214y2+/////ATip100142//////ATjnz2yz21//////ATlq00/531/////4AThqy/v1y2//////AXisz8q316//////Abhu27p717//////Abhy16q+65//////' +
        'Aags63m4y8//////AYhp6zk11///////AXfo60j74///////AXbn00h/46/////8AXfix1g933//////AWdjx0h6z1/////5AWdiwzg700/////+AXdhw0f50z//////AXdgw0e9zy//////' +
        'AXdgvwe85z//////AXcfvwd90x//////AXcfuud9/1//////AYcfttd8/2//////AXcftsd667//////AYbftsd615//////AYdfttd717//////AYcgssd7x2//////AZdgsue507//////' +
        'AZdgste4z6//////AZcgstf3y4//////AYegsuf207//////AXcgrse3v0//////AYdgrtf1v3//////AYfgrvg1z7//////AYdgrtg1v4//////AYdgrug1x6//////AYegrug105//////' +
        'AYegruh1y7//////AYegsug2x6//////AZegsvh214//////AZdgsvh333//////AYegsvh414//////AYdgrth4x3//////AYcgrth3y5//////AYbfqug2v4//////AYcfqth3x4//////' +
        'AYeeqtg2w3//////AYdeqsg2t3//////AYbfqqh2r0//////Aabfqqh1s1//////AZcfrrj2u4//////Aabfrrk3u3//////Aacfqqk1s3//////Aabfqqk0r2//////Abcfqrl1s4//////' +
        'AZcgqpl0r2//////AZdfqpk0r2//////AZcgqpk0r2//////AZcgppk0r3//////AZcfqql0s4//////Aacgqsk1t3//////AYcfrvj3t1//////AUjez2i406/////+ATfh44s/0//////2' +
        'Amfmtvt/10////y2',
        'AFawFpLJ1p6V+eFsAEZvFmMG0m3I+U/mAEWvFgJAodsxjKEiAGYyKkNFsl2haBSzAGe1PrQR3v6WQ1o7ADh1LwPR5y6bN3i8A/ewF2LIvqOXgScUA+evH5LIwsYFkguhA/evK4KKwveCjtyz' +
        'AAdsJmFEorf/Y2xwA/alGYvxbfcKcR15A/ZfHUmsVYVI3Z15A+abGRgqXSPDLgt6A+aYCKboQHC+SvdWA+aYCKbqPG7/k9ieA+bZDMctSI+Al/leA/caEPetUKF/h9ibA/caEPfsUJF/k8gU' +
        'AAabFOhtVKH/k5iQABZcGQivYMJCk7kRABZeGRkvaPLFl9jLACZgHRlxDPLHwBfNACahITmzDMNHyMcRAEajKVo2GLROzVeUAFbkLXp5HJVOnQeUAFblMYq9JKXOrPkXAFcmNZqBKLZRFRpf' +
        'AGcmMYpAJKYQGQqfAGcmNZpAKLZQLNuhAGclMZo/KKXPESqdAGblLZn9JIVPFRlYAGblLYn9IHTRGRibAFckLXm8GGSPBRjbAGbkKXl8GFSOERlbAGckLYl9IJVSL+qeAFckLYl9IKVTP7qi' +
        'AGckLal+JKVTZ5qfAGclLbm/LMWVZTrfAGdlMbnAOQYXVcvjAGdlMcnASRYWUgwjAGckLbl+OPVRSZsdAGckLbl9MMUOYRpbAGclMcn+OOXQbRreAGcmMbn+OOYSYLriAGemLbm9ONXUWJnj' +
        'AFflLZl6LLURXKhgAFfmLal7LJTQaOheAGfoNco/PLWTeUllAGgpPerCSOaUiZosAGgoPeqBSQbTgWnpAGgoQeqBSQZThUnrAHgpQfrDUPbVkWouAHgqSguGWRfWocuzAIhpRfuEVRfXncsv' +
        'AIhpQfuCUOdUmcnoAIhqQgvDVPeUmdnpAIhqRgvEWQfYqensAIhqRhvFXRfardpwAHipRguEXReamYoxAFinPdqCWQaZeUlzABjhLZk+RJaWRJgtA8kXFLK8KymOXAakA2rQ+SF6AujDVBll' +
        'AyoN8b7rACA0RDpy',
        'oAPVTMLSIGQETSIkSHuYEzfE2gEvgEkdEofFrjFlcEpfFphFphFoiFjgEjgEgeEefEddEccEbdEZcEdeEcfEbeEdfEZeEceEefEcfEefEegEegEdgEgiEijEhjEdiEegEdhEfhEfiEbhEZfE' +
        'dhEejEflEcjEciEfkEciEciEciEdiEgjEllEqoFslHtLJuAR',
        'oJgjMgdPgZQgVSgTTgQUfOVfLWfJWfHWfGWfHWfIWfLWfOWfTWfXXfcXfgYfkYgoZgqagtbgubgwcgxdgyegzeg0fg1fg2gg3gg4gg2hgzhgvggsggogglfgkeglegmegnfgofgrggthgthg' +
        'rhgoggmfgleglegmegmegofgpfgqggqggpggpggpggpggpggphgphgphhphgohgnhgmhglggjggjggjfgjghjggigghgggfggfhgfhgfggfgefgdehdehdegdegcegbegbdhcegdegdegceg' +
        'begadgadgZdgZdgaegbegcegdfgefgdfgdfgcfgcfgbfgbfgbfgcfgcfgcfgdfgdfgcfgafgZfgafgbfgcfgcfgcfgdfgefgefgefgefgdfgcfgbfgcfgdfgefgeggeggeggeggeggeggegg' +
        'eggeggeggeggdggdggeggfhghhghhghighigiigiigijgijghighiggigfigdhgchgcggdggeggeggehgehgdhgdggeggehgfhgfhgfigfhgfigfigehgdhgbhgaggZggZfgZggZggaggbgg' +
        'dhgehgfigfigfigfiggjgfjgfjgejgeigdigcigbhgbhgbhgchgdigeigfigfjgfjgeigdigchgchgchgchgchgchgchgchgchgchgcigdigdigeigfiggighjgijgjjgkjglkgnkgokgpkg' +
        'qkgrkgrjgsigshgtfgtdgtbgtZgtWgtSguNguGh',
      ),
    ],
  ]},
  // m11
  {lead:true, vowels:[
    [ // a
      register(127.8,
        'CSOTSNPJSgkvopyxx1wsodhlcbbhnpq557yztsv37/37FMQTMLMFbXiln/pwtwxrmcfndYVUbjp0z/usrs15//62FLQSMLHHUWohtnq/s41spafjbaTWchts561tp5z1//52FMQTLLIHXYpk' +
        'oso1svyomXhkZbSYbnwy7/ysnowx//95ENPUOLPFSagvlovuwxtvibijfXXeenv03/6xrmvy//37DOQWQLQGOdcmnjzwq7urmZhkefXWhhp5x/yooqn06/+9EOQXPLPGNcbpkj8su4utkagm' +
        'dcVXdfr+x/0rlil0///7EOQWOLQFPacskluu11wthahjcYVXdjtw0+5vuqlw//42EOQUNKOFTYdmmvp0311slcgkfWWUehmyy9yoqmou5/83EPQYPLOGPYcsjqpr5ytvjfdmgZVSXdksy1/x' +
        'rwruw7/3EOQTRLNFRUellypsvvvongZmlcZUYalptw45umonv886EOQRRLKHOUfiqmrpsuqsicZhseXVXblrxx4/urpov/75ENQRSKJHQVhhpjuqsznuhbajpcVWXcnp0t7ztkru1//7FORT' +
        'NKHHQXkhnjyst0otgZbijaTTXdgssx3yrkouy893FORTLKHINafnjnss1yxqkcblgbXTaclrtx/3xvpx0++5GOSRNKJFNYfriooutxpskcahhYZSZWj0t/u3qrmzz//9HOSSMJKEOXgmklos' +
        't3quifbkfZWUbZipzu5/0opu4//8HPTQPJODOUemkjpnvtqqkeWhmbYVbcmoszy32tpv2//7HOSROJKFNWemilmoqyoreYXfgWWRZZlsus0+2trx5///IPRRJJHHOYfoklmurwukfUcibXSZ' +
        'ajqtrz04uqz9//73IOQMIKGISanujmntqqpicTeiXZSaZjrsr155uv5+/+//KORMGKIHUZnmlopwprnjYYbfZTYXdivo/v8wxy5//510LORMGJKGVXojolttsqqiaWbhXaUacntwq230v55/' +
        '/+72KOSOJIKEUXkiojqussrkgTaeaZWbZls1tvx0ttz6//+8JPSRLHMEQUffniqptzwmeUWXhUXWYak0rus34vy0///6JPSTKILEQVggmioptvtkcTVXfWZYYckspsoz2z3/////JORNIJJF' +
        'UXlimjotpomhZQXZdUTgVetqqtt7vz2///9+KNQLFKKGWWqhmmrstnrfXWYcYeUdamn4o198y25///97LNRMFJLGWWqhnksrslreZUYbYfVaaloxrz/1zz4//642LNRMFKLGWVrhnkssunsg' +
        'YWZdZeUcborxp83yw1////85LOSPKHPESVjfniptsrtljUdanYkbcnzw2s42v12/////KPSQKHQDSUjfniputruljTdakZgcepuwxq11wx08////JPSSLHOEPTfenhqquwxmfWYYebbbehp2' +
        's/v/wwv5///8JOSRKILFOVegmjnuqvrlcTWWdWjWbdqn0o091165///+JPSQLHNEQUhfpipsqqpjeRYVdXecbmszvuw6wxy5///+KPTUMHTDQThgkjpqsxsmcWVXZajUaamtwyu/2wv2+//9' +
        'KPUWMHcDRUlfpisowutkeUWXZaeUbdto6ov/yxv7////KPTSKHQDVUmfmjotproldSYWdWdZYhquuuw6vxw6////LPUVNHQDQUgijmoptvonaWTXVbeWZaiworx8/z03+///KPTTKIPESWjf' +
        'qirrrrsibRXTbVeWYcpoxq42x025////KOSOKILEUXmhojprpnngbQXVcVVcVhspqv7yqvw5//86LNRNHJKFVYoknkqrpoohZSWYbWTaYjoqmyzxswz+//74LNRMGLJGVYojmopsqopgVVVX' +
        'YYVYZknoo7zw005///6/MNRNGKLFVWpiolrrrmsfZSXVbZUbZnl/ly7z016///65LNRNIJMEWYqjpjrqqpphdPXUaWcaXesoyq/63z98////LORMHKKFWYskoksqqmrfaQXTcXXgaklvox/0' +
        '3z7///95LOSNIJMEWYqjnjqqpopgcPWSWXeZYfyp2q+2zz5/////LPTRMHQDTVkgpjoposqjcSURTbcWgdpmunw6y216////LPUUMISDSVjgnhnlqupjaTSSPZZUhapoyow92zy27//8KPTT' +
        'LIQDSWjfnionpuqiaTTRQbbVgbootow4z404+//9KOSOJKJFSZijkklrmplhbPTQReuXXg0jro+202/////+KORMHNFJTflthomrmmmdXOTPUdhdcjnsn411424/////LNRMFPJHVYqjnmnq' +
        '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',
        'jEahHagJbgLcgMcgNchPchQciQcjRcjRcjSckSckTbjTbjTbhTagTaeTadTabTaaTaZTaYTaYUaYUbZUbZVbZVbZVcZVcYVcYVbVVcRVcNVcJUcFUbCUcAUcAUcAUbAUbAVbAVcAVcAVbAVb' +
        'DWcGXdIXdKXdLYdMYdMZeMZeKZeIaeGaeGbfGbfHbfIbfIceGdfFdfCdfBdfAdeBegEegIegMehRegWfhbfggfgkfgpgfsggvgfyhf0hf1hf3ie3ie3ie2ie0iexieuifpiflifhhgdhgagg' +
        'XggWghWggXfgafgeghjghoghtghxhh1hg3hg6if7if8ie7ie7ie7ie6ie5je2iexietieojekieiiehiegiefieehedhebhebhebgfcgfdgfeggfggffgfggdhgchgahgXhgVhgUigUigVig' +
        'XihZihbihcihbihZihXiiViiViiWiiYiiaiidhighikhinhirhiuhiwgizgi1hh2hh4hh6hg7hg8hg8hg5hg3ig0ihxihwhivhiwiixiiyhhziiziiyiiviiriiniijijfijchjZhjXhkWhk' +
        'WhkWhkWhkYhkZhkchkghkkhknhlrgluglygl2gl5gk8gk8gk5gkzgkrgkjfkgfkffkfekhdkjekmelpelselueluelvemvemvdmudmtcmscmrcmpcnnbnlbnjbngandZmbZmYYnWYnVXmTXm' +
        'SVlRUkQTjPRiPQhOPgONfMLcLJZLGUMEQOCNQAK',
      ),
      register(260.8,
        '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' +
        'xZhwZhuYgsXgqWgoUgmSfjRfhPffMedJdbGcaBb',
      ),
      register(365.4,
        'IFDhXgSLignnapomKDIedhTIQqn2bnnsMCLcieUHNmgzforpNBObkkUJQtkvgiqwPCJailVMLpjrscwkPCJZhjULHljjtbykPCJZgjULHikhzd1hPDJZgkUMHfkf2e0jRDGdiqVJNmmvzfsl' +
        'SCFdhpWMPllzxmumUDEfhqYMOgkr6lyoSDGcdkZKIUkkue0nRCJbcoaMIRsg/eolRCLXclbLJQyk1elmTCLZcldMJS9myellTCHhdlbMJUxc/c3oTDGkcjbNIWvb/a6pTDHncjbNHUsb/b6s' +
        'TDHlcidMHRui0c2tUDIdcgdLHSxi2b1nTDIecgcMHSue4b5pUEFpcibNHVmi1bt5VDFtdjbNJYjh3fz6VDGnbhbOHUlh2ct5UDIfafbNHRwZ4b5sVCJaaedMIPzeweroWCJcafeNJP/btf2q' +
        'VDGochZMHRlc0dquXDEqemZKLale1knzYDEsglZKMbqdzjozVEFibfaMHPnbzevtWDGbafeOJOxemk9nXDGdaffNJPudnk4pVEFkchZMIQmayequWDFjcgZNIRkbwfxrVDGdaeZNIPrZuh4n' +
        'XDHXYgbNHOydkoukZCJVYiaRHOskjrnjZCIYWfbNJP/honylVDGeZeYLIQoe3fvrVDGfacXLIRki4grsWDHaacYLIQmj/fqqVDHYYaZLHO1gxhrjXCHVXebNJRwgwlvjXDHYaaZLIPwjxiwl' +
        'WDHfacWKIVoc9jsqXDGgaeVKKZkc0kpsWDGcYbXMHSlh/gnpVDIYXaYLHQsb9gpkWDHVYabLIQ0luiojVDHbYbWLHQqd8fopWDGfadULLWra1jpqYCGidjVKSdwitpotWDGbYbWOIQqe9gnp' +
        'VDHWXZZKIQuf0hskVDHUXZaKISseyhtkUDGYXZWLIRyY6enoUEFdZcTKKT2cyiqnWDGfafUJNW8c3kopWDFeaeUJMYwa0hroUDHfcjUGVYjsyoquSCIadoUJUhm5q0stPCJblkVIYfnsv0pu' +
        'CHJhhdYXZqw46trs',
        'ASUnAl331WhITY5KAURoCm7B3dpLhjFXAUKnGlBI6fwSssJdAVBmPnJSRg9VAIj/AY9oVrRddjOZEVrIAZ9sZuXmlpZiLgKVAa8ubxaposhnQjSZAa6uczZnnsjpUiLYAY2ta0VhinfjVa7Q' +
        'AWzrX0QcbfXZRSyAAX2tZ6SfbUZYKSyCAZ9ygFh1AD8MtLI6AZAwfDk3/C8MtJG1AY/tb+g07/4GMCAqAX+sa+e06/zCMCBpAY+scBh18BxEMECpAbBwgIo9EM+LrQ42AdCzjLtDKTKSpa0B' +
        'AcCyjJtEMUNVoerEAcBxiIrCKRKTncjBAcAyhHrBHOINfXxAAdB4iKtBFNHKbS2CAfC+kMwFHQKQlV8aAgD4mNzJNXQXueAYAgD2mPzMTbXasp6WAfB1jPxKSbqXjqvTAe/1hNuIOZISflyQ' +
        'Ae/3hJuFISKLeS7PAgA/iKwFFQKHbO+SAhAAkNwDEYJCbF4IAhCCqT3Paoeor7sqAgCBoV3Uaoclp8VnAfA/lRyPUkUgk/9hAf//jLvHJWLMfU3WAhBCmN0MNcTWle9dAiCBpS4RVnagpzzi' +
        'AjDDsW6Wcshkq8ogAlGI1cDhp7TDKuhYAjEFwY7dl5N8AUd4AhA/mLxEFQNH3Y66AiB/nN0ILZWXqjAdAkCAqR5OSiedjzJfAjB/qS4PUkfgh2HfAh/ApR0OUjQfn3HgAh+9lLwGJaPSPg2N' +
        'Ai+8jIvCCRKKRT1IAj/+lIwECSLJSV7MAkA+oN1JMcXWWlAaAjB+pR3MRjmdkvEdAhA+oR1MQjgZlyBdAh+9kKwEGZRKeZ5JAh98iFs9/SOHRV4FAg88gElx9WbhziKnAi/+mMxHLhcdvlCb' +
        'AiB+pQ3LPmneptEbAg/8mNzGKhoWkk6SAf+6jIw/DXiKfVxGAg++jHv+/SNEZNvFAh/AjIwA+SkBYL1GAg+9hFs78Qo/TI0EAd63d/ervyl8evUQAZ0xZzQcenXEWrjFAXxxatMWXeUBTpk9' +
        'AUs0JsIUMgSBTVf3',
        '3KV3QP3UY3VY3VX2VK1WH3ZQ3eX3jJ3nWneZYdMSfRRjSahMgfOdgLXgLWhLbfMohXwkHpjYbgQOhYSjXnhf3oP3oRhddLgVRgZnedqiVZdVHjVHlTJjdheWpgVjeXWdSOgabgWvhOzjGpfY' +
        'adOXfQkdY1jS3pToddWbMYbNhYbvaV1gJ3cS3fY3cP3TZ3Aj',
        '/Sd/Td/Ue/Ve/Ve/Wf/Xf/Xe/Xe/Ye/Ye/Yd/Yd/Zd/Zd/Zd+Ze7Ze5Zf3Zf2Zg1Zh1ah1ah1ah1bh2bh3cg4cg5df7ef9ee+fd/gc/hb/ia/jZ/jZ/ka/ka7jb2jcxieshfngfifgdegafg' +
        'YfgWfgUfgTgfSgfRhfRheQheRieTieVieXheahecgfegfggggggggggggfggdggcghaghYghXghVghVghVghWgiWgiXgiZgibgiegihgikgiohhrigtiguigvjfvjfujgrihpihmihihiehi' +
        'bhiXhiUhiQhhOhgMigNifOifSifXigcighihmihsihwjg0kg3lf5le5me5le2lfzkfuigohghghafhUfgPfgLgfKgfKgeNgfRgfWgfbgghghmhhqhhshhshhqhhnhhjgiefiZfiUgiOgiHhh' +
        'CihAihAjhAjgAjgAjgAjgDigJigQhgWhgcgggghkfhnghpghpghoghnghlfhjfifficfiZfiWfiTfhQfhPggOggPggSggWggbghgghmghrghuggxhgyhgzifzifyigwhgthhpghlfihfidfi' +
        'afiYfiWfiWfiXfiZficfhffhkfhofhtggxhf1ie5je8kd8lc8lc5kd1jdvieogfhfgcehYdhWdiVdiVdiWdiYciacicchechhchlcgpdgsdgudfxdfyef0ee1ee2ee3fe4fe6fe8fe+fe/fe' +
        '/ed/ed/ed/dd/dc/cc/bc/Zc/Xb/Vb/Sb/Qb/Nc',
      ),
    ],
    [ // e
      register(124.2,
        'APUdr0vtyqooqqneZenthotvqmr8364zqv45/+5/3333BMMReljjkkikrnibXajicirryvv2+64wtpy67////+++BKKPeiefjdcejgdYUYigbjloonrxzwvspt58+8640000CJKQeidehdcd' +
        'gdYVUYleorwopry812tru5/88/9zzyyyCJKQbjccgebacaSPPZcZksrolry42xpou8//73zpstttCJJPahdcgicbcYQOQabWgqqoo0/86xqrz7+///901111DJINbjcbfidbcYROPaWSaghf' +
        'dn3//5vv08+///2tttttDJINbjcbfhcbccRMLZXQXeecadr633uu2/////84uuuuEKINckedfcccdbUMJWcTTcbYVWjy41ztt2/8///6tsssFLHKZefffbddacXOJQXTQYbYURTds430wqt4' +
        '98//////HLGJZcdffbedZcVMIQXROXaXTQSds21xuru4747/5444ILIMcfegfZbdbZSKGTXRPZYWQOVhv2uprsz/66//6555HKIMakeddbZZZYNKMVSMUaWQMQdt0snot1//9//4uuuuHKFK' +
        'akfccdYYZSLLRZVRYZVSSdr2vqsvz/76//6xz000HKGKZhdbbcYXYVLKSZUPZcdWTZiw7tqsx7/////2stttFKHLZgcbZYYZaXQMLVZQUcbURSalzynory9/////6444GKHLchecaYZZYVQL' +
        'JUaSRccVSTZhr1sstsz947/81000GKGLehdcabYXXVOLLUWPUdZURTbly0tuuy5/7//6zyyyIKGLchcaccXVWRJJSaRNWcWRPVdn0stuu0+////3uuuuILGKbgcbcdYWWTKJTaRNXaXRPUbm' +
        '0rnoqy+////5yyyyJMIMbgcbbbYXXZJIQWQLVZVQNPVfuuroqx2/7///7666HLIMagbaYXXWWVLJMTTMTaYSQRWhy1rprv4/59//3333JMJNbhcbaaXWWWHHRVPMXZURPUcmzxqns09////7' +
        '2111ILHLagdaacWVXRIISURPXZVTSYitzuqtz7/9///7yyyyJLHMafdaabWVWRIITURPYZVSQXfr0rpqv2/+///6yyyyIKGKZfcaaaWWXRJKSUTOWYVUSXgq0wtpv3/9////0000JLIMZeba' +
        'bbXWWTHHTWRNWZWTRWbk0uuns39////+4333JMILZebabbXVWTIITWRMVYVSRVakytsqw7+/////7666JMJNafcbbbYXXZHHUVRLVXURQSYgwxqopy9/////7777JMIMZebaabWVVRIISVQM' +
        'VYVTRValywrpv4//////1111JLGLafcaaZWWWOKKQVSMTWTSRVcoxtsou5/+///+1222JKGLafcaaaXWWPJJQVSMUXUUSWcnwwqmt5/9///70111JLGLaecabaWWWPKKPWSMUXUTRVajyrqo' +
        'u6/+///+0111JLHLadbbbbXWWSIIRWRMUZWUSUXgvurry7//////3333JLHLZdbbbbXWWSIIQVQNUaXVSUWfvuppr2//////4333HKGKZecaaaWWWPLMRVTQVYXWUVZiyutsv6//////9888' +
        'HLHKYccaacXWXTJJTWSOWbYVSVXgw1wx7///////5555ILHLZccbacXWXVIISVROVZYVSUWgvzrxz6++////6666GKIMZeccaZZYXWKJOSVOUYXXVUWer003vx7/8///////GLIMaedebZaZ' +
        'XVMJKQWOQVVWUSVYhwywtu3887//9999HLIMaedcbaZYWVKJNRUNSVUTRRTboyvqrx9/8///////FMLNSUUVVYZbeUHIWWcVabaXTUXeijjijkklnopqrrrrHKGLZedaacWVXPKKRUSQVWWV' +
        'TWdoyyrw4/64///5tuuuHLHLYdcbacXWYXIIUVRQXbXUTUYhxztus2//////2111EKIMZfcbaaZZZUNLLScTTaWXVVYfo1zxzy9/8+//6555FKILafcbaZZZXTPMKUWRRYXVTSVbkyytpp2/' +
        '97//7777FJIMafdaZdXXZWMLRWWPXaXSQRWhwztrqz/+////zzzzGLINafdaaeWVZUJJSZRNWcXSQTZmxrror59////3ttttHKHLZfdaZdVVYQKLRYROWaYTPSZlzpqqv/59///5ooooFKHM' +
        'ZecaZbXXbZMLQWVOVYaVRRUeyyxuqz//////yxxxFKINahdbaZZZYUNLNUXPTWVURQUdpypopu/++6/95444FKIMahdbaaYYYUMKLTXQTVVTSSVcmzupou8/6///4333FKJNahdaabYYYWKJ' +
        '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',
        'AHAAIAAJAAKAAKBALCALDALEAMFFNGLOHRPIZQJfRLkSLoTMqTMsTMtUMtVMtWOsWPqXQoXRmXSjXThYUdYUaZVXZXUZYSZZPaaMabDacAbcAcdAceAceAcfAdfAdgAehAeiAejHejRfkYfj' +
        'fgimghwhg2ie3id2jbzjbujbqjblibgibZhcUhcPgcNgcLhbLicNidPidTjdakeilgpmgtmgvngwnhvnhtnhqnhnnjlnjinkgmkelkclkbkkckkelkhmkkoknokqpktpjvpjxpjzpi0pi0pi' +
        '1ph2ph3pg2ogzogwoguohsohsoisoirojrpjqpjookmpklpllplmokpoksokvojxni0oi2oi3oh4oh4og4og4ng4ng3ng2ng0nhyngvnhtnirmiqmipmioljpljpkiqkiskhvkhxjgvjftjf' +
        'tifsifqhfohgmhgjggefgZfgUegPdgMdgLdfLefMegOfhSfiWgiahidhiiiioihwig0if2ie1ieziewierifmhfggfcfgXegRdfNcfKceLcfMcfPceTceZdffdgkdgnegqfgsfhughwgfwgf' +
        'vgftffoeeiddcceYbdUadSadRbeQcfQcfQcfRceScfWcgadhfdhifjjgkjgkifkgfkeekZckVbjQZiMYhHYhAZiGaiMaiOaiQaiSbjWcjZdjcdkfekieklfknfjofjpfjpgjqfjqfjpeiodh' +
        'nbgmafjZegXccVbXTaSRXNOTLLORIIWFDTBAPAA',
      ),
      register(256.4,
        'ELNIGNXXVTbpnmkmzqpnnnFHLKIJOYXTTbfmrpttummmHHLMLHJeZSSaaksmnzwsssKKNPPEGZdVWXagqmfyosssNOQTODFbaYVZgip1pvvrrrMMSWMEFUTWPTZguoiqwzzzJKPSKGHRRQMR' +
        'UXm/irsxxxIINOJJMRQMJNUZoypovsssJJMMLLNPRMHLTbppmt7tttOMOMSHIVRNIJPXnmo0ywwwQMOLRGHSUMJMOXnlivtrrrPJOKOGIXSLKOOaofqrs333OJOLOHIYSMKMNZkcqprxxxPK' +
        'OMQHHSTNILNWijrqrlllRNSOOIJRSNHJLSjfsyplllQNRNOIJRRMHJLShfrzpnnnPKPMOHISQKJOMWhbntrnnnOIOMNIJURLKMLXiaowooooPJPNOIIPQMJMLThXnnulllQLRNOJJOTPJHKR' +
        'geurslllPMRNOJJPROIIKRhftsvrrrPLQNNIIOTNJJKTgcrnwnnnPIPMNHJWRLKLMYgdorqnnnOIQNMHJXTMLLMZgcpqtoooPIQONHISPMKPMWjaomtoooOIQNOIIPTOKLLTgcojujjjPKRN' +
        'NJJNTOJIKThhpnskkkOIQNNIJSQLKNKWglokpjjjOHQNKHJVTOLNNadpmsotttOHSPKGITTOKNNadpqtlyyyNGRPLGIUTPMQNYgqoxntttOIROOIIMSPLLLTiemqlgggNIRNMJJLRPLKLTio' +
        'lqieeeOHRONIINPNKPLUkgmqlkkkOHTOJHJRRPLMPcakwojwwwOITOJHJQSPMLNaYkqohxxxMFQONJKQQONPLVijrqiiiiQLYQLKLNNPKIJNdaktmiiiNJROLKKLOPLKJRknprkfffNHQOMI' +
        'JNPOLPLVjjprkmmmOHTPKHJQQOKMMZaksohuuuNGSPKHJRRPLNMYakqoipppNGRQOKJLQRKLLThfkumjjjOJSPNKJLPPKJKTlglvjiiiPJSQOIILQQKKKUggjsmiiiOHQPNIKRONLLKWipms' +
        'illlOHSPLHJRRQLMMZgpnrjsssOGRQNIJSPOLLKWiomrilllPIRQPJILRRKJKTgfktplllPJUQOKJKPQKIJSlgm0okkkOGRPNJKRONLLJWiqnrglllOHVQLIKOOOJKPehowlmwwwQKVQLHJO' +
        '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' +
        'vfdsedqdcncclaciYbgXaeUabSZaPYZLXaIUbDS',
      ),
      register(363.4,
        'BUULNSRVgut84nnnDOQPMKHOTfepoeeeENTLNMHLPedodaaaENSJMNHMMbgqkXXXGPRJLPGKKZhoodddIQPIJOGIKXkojhhhJLMIJNHJKVhhqjiiMLMJIJIJLSfjrmllMMNJIKHJLTfjskjj' +
        'KONJLRGHJViipjjjLQPLJLFILWkongggNTPLKNEHLVhrmgggOQOKNTFFKUgqplllOONIKNFHLUfonhhhPOOJJLFINTfosmllOQOJLOFHLWfpoiiiOQPKMREGLVeqsnmmPRPKNTEFLVfrqlll' +
        'PPOJLNFHLVemrlkkRPPKIKFIMSfmu1wwRQPKJKFHNTfovwttQSQLMQEFLVeosrqqQSQLNREFLWfrqnnnRSQLLNEGMVgmrpooSRQLJKEHNSgnt/11SQPLJKFHJQgmr0xxTRQLJKEILRfpqtrr' +
        'QURLMOEGLYhrsqppPUSNMREEMWisqqppQTRLMNEGLWgqronnTSRMJKEIOTfoqzwwTSRMIJEJMSfnpurrTURMJJEINVgqrsrrPVSNNREELVgsqpppQWTONQEEMUhrqoooQVTONQEEMUiuqrqq' +
        'UTRNJJEINRhnnyvvUTRMJKEIMRhomvttTUSNLLDHNVgppmmmQWTONQEELVhoqoooQXTOKLEFLUfmsnmmQUSONPEFLUgooqppUTSOJKEILRglmtrrUSRNLMEIJPflnywwVVTOJKDINTgmoxuu' +
        'PWTONPEFKTgpoonnQWTPNPDFLUinnpooSVSOMLDILWhmommmTUSOLLDIMQflo2zzUURNKKDILQfkmsrrRVSNMMEGJVgnnnmmPVSONRFFJTfqmonnPUSONPEFITfoopooRURNKLEHJWhnonmm' +
        'QUSNNOFGITfpqqooOWTQLMFFJUeponmmOXUQJJFGJTcnulllOXTPIIGGJUcotlllQWUPMOFEJSgprqppRUSOMLEGKUhkuonnSRROLLEHJOhixuttJRRMIIHHLXmz6oooAPXYWXVfliou4nnn' +
        'AafdZaabakrxy333',
        'AYx8Psu4FkCd+0UsAcwEUz0HNnHhDDu4AczJY33RUrMmIO2KAe3Kg68TZySsKTzPAj7Lk9CWg1gyVftTAx9PmCLbq1o6ew7bA//VmHZl58xLmHYrADAaoOjsAC4SxTjZAB/ZoNir/B2PwSgD' +
        'A59VoHdm5BuCoIR4As/WrOfp7GzIoNQ+Au/ZtPkuBL6PtVZCA4+crJqzGM9Q2aiGA+/epMt2JMDU8goNA//fqNt3JOEV8iqOA8+coIp0FM9P1XiGA59bqDp1FR8P2ZiHA5+ctFr4HVAT6eoN' +
        'A9/fvLv8LXHY+hyUABAixSzAOaOdDo6ZAA/gwRw+LYKaAs1UA79duGr6HXAU9frNA5+cvGs8KZAXAjsRA9/fyNxCRfJfFo7dAEDm5X4JZoTnKpBmAJHuGgGUp4u9vSy8AIGsGhHUp3wCuUqG' +
        'A9Af3Hn8Jj7S1bpMA3+czJp8MbBe8juTA8/f1OvCRhJiEn6aADCk6X3IYlVpU7LmAEDm9Z5KboatZ9VsAAAi4UwDUfOmM05iA4/d2Pq+ObElCrzaA0/e5Wr/QgGqCs0cA5Bh8YvBTmHsFrub' +
        'AEEoBd9Ne0i1Y5g7AFEoDc/Ph3m4fNm/A+Ag4QtCUbGj+o0RA2/d4Qq/QdGn/pzZAzAe7Tq/ReHoAqxWA7Bh/SuCUkFpAqxRAHGrKiETq7v+nFr/AKIvPkJc0D3H/6FqAEEnFe6PiuYxR0Vu' +
        'A5Ag/WuDUlJpHrxfA4Ag/VvEWkMpJw7hA/CjBX1LfrWuR3ToAEEoGd+Smyj0c9e6AEEoIe/Sn0l3hKn/A9Ah+QxGaqPkItAUA4/e7LuEXkOiJw/bA5Af7MwHZlQkMzFdA8Ag5QxIbkSlLzJe' +
        'A5Af6PvFXlQlHvCaAzBe+atBUiOqDs6aAtCe+cr+SfLq/pzWAtBe9Zr9ReJm+o1WA1AeASuBUiNgCr7bA/BhCRzHbkTgGwEcAGFoMbHSrEQ+ql8VADEiBW+KlHL/yq7OAkDd6TrFcLkTI5UC' +
        'A0Lp5MLQVCNdI6Ur',
        '5AX5AU5DQ5Gj5LnvJsdHkVMSYOarOd5ZV3dfnaacbfZeZidZofEpgHdfjViPbjhngOqfIggfRjSJhdPkdkdcrfPheaTlTOlJYkireWxgalgkQnRPnSekjvhezhhiejMocJmcVqdqfbsiWekf' +
        'RnTSlThgcqdMldWgebmcRzcl5da1cnqblaZsSXhRAv0A05Ak',
        '/AU/AV/CV/FW/HX/IX/KY/LY/MZ/NZ/Oa/Pa/Pb/Qb/Qc/Qc/Qc9Rd4Qd0QdvQdqRdlRdhRddRdaRdXRdWSdVSdVTdWTdXTdYUdcUehUemVerWfxXf2Yf5Zg7bg8cg7cg6dg3egzegvegreg' +
        'ndgjdggdfedfcdfaefZefZffZffaffcfffffhffkfgmfgnfgofgoggpggpggoggngglgghggdgfahfXhfVhfVhfVifWhfYhfahfdhghhgkhgmggoggpghqghpghoghmggjgggggchgYhgUhf' +
        'RifOifLifJhfHifGifIifLifPifTifYhgehgkggofgqfhrfhqfhpfhnfhkfghfgdggZhgWifTifQjfPkfOkfOkfPkfRkfUjfYjgdigjhgnggrghufhvghwghwghwghthhqhhlhgfigZjgTjg' +
        'QkgOkfNkfNkfPkfSkgVkgZjgejgjignhhrhhvhhyhhzghzhhyghwghsghoghihgbigVjgQkgMkgJkgHlgHlgIlgLlgOmgRmgVlgalgfkgljgqihthhuhhuhhrhhoihlihhihejhajgWkgUkg' +
        'RkgQkgPkgQkgSjgVjgZigdhghghkghnfhpehqehqehpehnehlehjfhhfhgfhffhgehiehkehmdhpdhsdhvdhzdh1dh3dh4dh4eh4eh4eh3eh1dhzdhwdhtdhqdhmdhidhechachXbhVbgTag' +
        'SZgQYgQXfQWfSUeWSddQboOZ0MX/KT/JQ/IN/GK',
      ),
    ],
    [ // i
      register(128.4,
        'BJJap1mwwox34wurnwnxpoeefinz7w9qvv/////8yox0CGKVtujqwjjwuqliggnpqnficedlwtrpnqu9/+2ywno0EEISvuk3skiwrpigceikmjbcZbcm093x4267//53yul1EEISpshotmer' +
        'qngeaYcfgcWTSUUfxxsqrnw6/9+55tu9FEJUs2jtrljyrmhcYfegeWTSTReu0yrtp/4/83yvmv49FEJYl3l/njktrihaZbgcaUYTTYn+ztnqt7/54zwjv233EEJWh0nsngnpofbViabaUVUV' +
        'Vl7zxqtx//874xp3//+/FELVh4ppofomndXUecYXSPRNPbvvsxp33/9zzqiu687+FDKVh3pnrhnonhZXXZcWXRUQQWh2vrvq5+63yxphy69/GHKai1mqsgmtogZUVTYUPQOKJLUqupilx4/0' +
        '0xrju8//HGKbk4morhotnfZRYTWVOQQJKLVpushmx9/22zpnx///GELXg2mmqf+nfbSaWVWQQUIOSgvv4kq/861zvt8///4zLDMdjvlrnmspbVNecUUSPLKOY3xjjl/+951oqx///3uxJELd' +
        'komonmqlcTObbSUQQJLQcywmlp/++/0sv5///0y3JDLXf6oqrgooieTVZaVQWPPMNVpyukuq///72tu3////HELZg1mtqjjnldUQZcWTTOVKNRawxrolx//945w18///HEPaiyopkmolgYSX' +
        'XYTPTOLKMSvvpnpm/8971yv7///6KBUeo4oslqxrnjagdhbXXdNPTavwjri////3/x////73FDUyqqpqsnjmaTRghZbdWTMMThxzpor4//9929///+/8JBUfs5wsigqnhaWhiZXVVXPSSasy' +
        'rnk0+///8v//////IDQbm0ologlondUOeeXVTURPMNOa4ullsq//+83x3///GEPYv0mooejnndWSXbXVTXSWMPMRmyp1ok6//83vn4//GDPYu0nqnhjnndVOfbYWRXRUNOOWrwsqwo//863z' +
        'r7//GEPbqzomnfkmpcSLncXcUXWPPLQfuwsqoy//62yp3+//GEOcjwmioenmjcTSaeXYcTaMMLWqtpoop9/531vx////HDPZmwokofopidUUecYYYVRLKPb0vgkmw/667yx2////HDOZlulk' +
        'phpnjdUTeeYZeUUKLNY4yhkjr83751xv8///HEOZluolngrnhcTVebWVaTQKKQb0vhjmy/9/82y3////IDPZmwumnhmmibTXccVUYSPKLTd14jnn6/+/3yx1////HDPZmrvqmrkmjbVXfaXU' +
        'bRPKKSbttmxi6///47z78///IEPYmqypnrmlhbUYdZUSWQNJKUbwvjtj9///33y28///HEOZlqupnrllibVYdYTUXRQJLSazwiojv/9/550s1+/8GEOakurpnpkjmcTSbaTVTRUKKQXuykpf' +
        'o6//80ysq171GEOcmytrnolkmdSPebUVUUTLLPVqvkvek5//+30yq486GDOalrwrmtjkjaVacWUSXSSLNWhttyiix//451zr1/+/IDQZkr1ppnnifXSYYWQPUSNNNVjrqnit8/550zvz+///' +
        'ICQZms3qnqljiaUWbWTRXTPONYhtqnkm/+5701xx7///HDQYnp/sntkljcVVcVWRbSRKMUfsprfn1//5811t3/9/GEPbmtvsmrjkmdURcZWTYSWKKRVmrmphv9/69yxou238GEPdnyvroolk' +
        'neTOgaWWYVTLJPSntmuhn48//71zr3/+GEQelyxqnpljmcUPYeUYeTYKNRWzvhjnn/99+04r/5//IDTblxtqplpigWScYXSZSTLKRbprrlk1++821vr39+//LBVbmyqwnmpjlTSkbZXeTXLO' +
        'Wkrtykv9///62vz6////KBUaotwurtqnndZcffYacXVPWgyztuu8//////x/////EEPYrxuwolmlkgSPgabTWZSTMQalwvxos9//////z///GDRatyzxponlmgTQwcZTWWSOKPbmrsnkr9//' +
        '942yq46/FDRdotxsmvkkncYXZaUVgTVKOXjss0jl1//865zu67//HCUasrpxmrmkjUVkkYYgWbNQdluwsm4/////917/////KBUaqssxorolkWWhfaUaaZPNZju3yot9////882/////FDOb' +
        'rtvxqqpvqtWWhkfiueoQOahtxmlp6//////z7///FDQV1yqytomqjgWSYcYSWdYYOOZjw0yu2/////873///FCPZrwvyqpoqmjTTvgcVZhaYRZmv7wqxt//8/+60+///FDPbxpyvqxpxolaf' +
        'hbVWhXUMXlwy2wr///742xw/////JCSaqrqunrnlhVTjcWSXaWNMbowvwov//+/78y//////ICRatn2totkthcTbcXQTbVSLUnx1xmm3//6/82y//+//FGOZq0ywpmmpihQPebUNSVUQINaq' +
        'snoif5/510wuo37/GEPaww5trmpplhSOtbWQSXTQIQgrtvtml9//621xq/8+FDNdqq4nonnoldUTcYVWZWXMOZpu+pwr//9620w16+76EDMbom1lomqmjZWbebYcdcWRaq33vzw//9+32w5/' +
        '////GDLZnn0lniohgRQfZTWYXXNQbrrupmy//452y877/+/3HCKbmquokjnkgRScaVdebePXpvxvpk8/8/+4zq/7///3HCJbjoyusppoeSWocZdokfYYmw/x0p1///52xs56//75CETgsqyw' +
        '+4xytkfrqihorulhs0x7os0//9//9/v////6ECS9wx232u26zkr1/rlv1wv/s/40z41200//870//78+',
        'Am2SzJR/UzGBc+c8UzBpBjFZyJc3sdxi+vkAnQ2LuLfFAo3RuJTAZ3IJgDiDf3V2W3Un/To/uO1UrGh8iW4TyNiDAn4NxFSXX4HNdAe/c4Y+jGh8UtBSug/lBfRBta9Z4TpEAl2JsAPYLwAJ' +
        'SxOsDZ2UzTsDfyJbysMtGi6MIf9ZvQl+Al2J37MWNv/CRyNqAd2Z2UmEbsEYXxRuFjwIIf/ls/e9Al3O84OLU2FEZ9Y1Ep6k/apKhuBOa5a2L1fCa4MrwYEfAo6WD4YIgDORtQrEM4h9fzWo' +
        '5OItVyQqL5eAe8TtzXCYAs/cL/mWwXmmTuVuPtR3SvPk1JbqXsMfD+gEmHj+bHuBAuCeQPoc3cysX2b2S7aCYAO+pl0eopggGReFmLmEeEyKAsCcPUjY2WwnMzQvDvUwSyMyGczSX2evKFfQ' +
        'wW2TsI1rArBaMTjV2UsmPyQq5mPsIq7p9RnJLiMmv2bEhDq+Z+YwAsDdMZraAclxhBeseLoFtOo5LPjgEQIkq4aJc5m7UMhzAqDbJcscDeb3lGgYeQwOuSo8Wn+lCPq3eIqRh+mNTUpJAoAZ' +
        'HShU0Y7g6XokpXzTxSp9c3Ah117MY/eowRpQNavSArDePRoZ2f3reSjtfRqNxMwAe0xe4pEHB+gr3WrKpYyWAuDfPOlW2d0oX1UlS7W7S2fyLfyPm4W2+UnW+e1OoM1lAtDdPMoS5iBrY4Ul' +
        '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',
        'AJAALAAMAANAAPDAPFAQIARKARLASNASOATPAVQAWQAXRAYRAYRCZRGZRJaQTbRfcSlcTpdUrdWrdXqeYqeZoeamecjfdbfeTffOegLfjJglHgnHgnHhoJioPjoWjodjokkn/kn/kn/km/kl' +
        '/km/jm/im/im/in/in/im/imsjldjkZijZijahkhhlthlyilyjl0kk/lj/lh/lg/lg/kf/jf/ie/he/ge/he/ie8jdtieUigGiiAhjAgjAfjAfiAfhAegAffAgfAhgAhhDhgHhgLhgQhhVhh' +
        'ZhhdiigiihiiiihhihgihfiheiieijfikhikjjjljjljiljikjhjjiijiijjjjjjkkkkkkkkjklhjlfjkdijbikZhkWgjTgiQfiOfiNeiMegNegPegTfgYffegfjggmhgpigrigrigqifoie' +
        'nieliekheiheggfcggXfgSefPehNeiLeiKeiJeiJeiKeiNehSfgZfhjggxhg6ig9jf/ke/kd/kc+kb6kb2jayicrhddfdEdeAcgAbhAbgAcfAdfCdgJdfRdeXeeceemfd3gc8hb+ia9ia7ia' +
        '4ia0hbufciddQbeBZfAYeAYcAYcAYcAZbAZZAZYAaYOaZibXrcY2ea4fa3fb0gbxgbugbrfcofekdgWchAciAcjAcjAckAcjAcjAdiAdhHdgWegiegqegwfg1ff6ff+ge/gd/gc/gb/ga/gZ' +
        '/fY/eX/dV/cS/aQ/YO/VM6TL1QJwMHsIDuDAvAA',
      ),
      register(258.0,
        'Af/osvoxmeloryypyox6v2BWufkddZNPSTUhqlbosuo3BZjjhcgWNQSZSdrmbpnmiyBYhjgjiYSMXZWhuoZvwnf0AVigglgaRNVVZfusYruql2BTheeheZRPRTUYupktqvluAThddfdYUOSU' +
        'Xdvrkuqqh4BWiedfcWPOWXVi0shsqog7BZkdddbSOOVTPkrtpp2po0ChjcedVOKNOMPmisxqoe/zDchceeTHMMPJWqhoprrh/1DcicdeTINMLIbqhlsslqw3DaicbcQYJNKJcnksqrir19Db' +
        'jcfdTMMLLGblgmtrlp21FbjcfcUJLLMFakfovsmo13GbicfcSIKMMFanbpssoo56GaibdbSLJKKFdhiytqis22DZkbaZNVHNMKigk5qok52/DZkcaZNWHNMKkhg6rqk74/EZjbeaRMKLLGei' +
        'dwvtjt64JZmcaZQGPIRFMhcavoniv5HenccaPJLLPERhffutlm/3GXkbadNOILKFgecttqaz8zEXlbYaKYHPLJkehutqt57xEXjabbOOJNKGgfcrwqdz/tHYkabZNMLLQDUfcfxwmp85Hbma' +
        'caNRJNNDfebjwukr73FXjaabNOINJGkdduvpb9/vDXmcYaJWGQNOmckuusq/4yEWjbabMPJOLHkcipyud//uGXjbcbQLJOMEieepyvhz/6HXjabaNMJMNEicdqvujx/0GVibZcOMIMLEmbbt' +
        'xuc8/tFVjbYaJWHOLHnZettvj344EVjcYaKWHOLHnaevuwl344FVibZbLPJMLGoacxuwe5/pGWibbcPLJONEnbZwvtc5/yGWibacOMJNLEpZZzvtb//uFVibYaJQJLKHkZb/uwhz7rDWkcXa' +
        'IaHQMNlag0uut/4yDVibZaLQKOLIsZd3ywh+/yGXibbbNMLNODmbXuwuh0/yHXicbaNMMMNDndVwwrhw/zEVhbXbIOJLLJlXZztxjz9zEWkdXbHcIPLMkaavsrz54sDWkdXbIVJOMLmaazsu' +
        'p16yFWicbcQLNMOEwcV0wtfz/9IYicaZMOMMNDneUryums57GWicZcMKMLLEmbU0wrf232EWjcXaHWIOKLmZawruq1/1DVjbYZJQIOKKlYd/vwi8/2GWjbbaONKOPDobWuuxix/5JalcaaNN' +
        'NMQChdUqxypu/7GWjaaZMMJMNE8aV4sse3/wEVjaYYITGRJLhcbusrs47zEVkaYWKTHRJMidZttqu16sEUjZZXNNIPKIkcVxuqh79sEUjZaYPJJOMHzfU6tri67sHUjZcZPKKOPDheZxtuls' +
        '5xIWkYbVMMKRPDZlXxxtmo62FTgUaSNOOOREblUurvnt93CPZVXTJLMTVNknY6/wru+pBLWXeYNafheb/og/t4xx1zBKYfegYfZd0jpok5ptz9ty',
        'A/Jf4V6Sq0Ki2+vOY6ct7MA8Kc6T4Tp4Lj4AsVW+WvAXA8MgAT8XpCLm6AqYT/VuBZAARuJeKk+YuJhoYCSzSr9YACVvLnOpDYtGhqT8TyNuDWABYtKlOoDUqBcnPzTmEhBFAAXrIiLl9Pl6' +
        'TgJqIe5WuAA/SsJlNo+Pn+WaHsFo6YquAAOxPtZyIb7bge+6Q9EpzsAFJzUydxQiGppjMzVqLl7lAJCtPrQl/Ru//7V6YzTiVlAJ9qMqNh8Oq6C+T3W1SfQqAG4mJmKW2Egrz0DiKrDJCGAF' +
        '2jFgEJv7ZjqmzQ8W16nCAF2hBb+Hp2TeietBsJnsc1AH3iBc/Jq4Vgjjv+sMruk2AH2jFhFKw9aior1F/b24sDAGzjHkIR0Acjnw9XEh576WAFxiGiINz+afkw8kGk4mAjAFyhEdEGs2SU5d' +
        'heZweX9mAEEnIjPW6GWH9sNcMgENseAIGsQsXgIU2QKJ+3pMCDoZAJ/oQqSb/QrzL8NxW0JIQ9AH5lOnPU7Kltv4HlTxBTaIAG6jKiKN1Afnnr5G9dx6WdAHAkHfINy7algcz8qOu0XYALDp' +
        'OpTXDRxIWIovhHxyXUAJ9nOoQT7Kmqz3/lNr5xUyAG4lNnOU5Ikoo2DfOu4sY0AG5iKiKKzAdimqzQFcuqZkAG7hGdEIs6WdggpDsMrlbhAIAjIhHQzDgpsqAQBk7LTqAI/kLlKR1GipusAW' +
        'Em6OPsAG7jLmKP1Fglir/WFnwXOrAF6iKlJMzCejep8UDknVMfAF7hIiHJv+bfgi0J2ZlMGZAG9hIhGKu/bgjh0FzXs2BcAI+jLlKOzFhloq7OBi0iNrAH9lNoOQ3IlomvAEJuzeXrAH7lPq' +
        'QS6Mnpj1F8U30hjqAH7jNmNN2Fikfu6bRnwnimAI/iIhFMv+adYbpiiJjnUFAKEmOqPZ9Pw518SWZBbldBAKAnRuTW+Quzs4NGZA/qiAAJ9nSvTU+Ruwo5NCcECvmOAI9mRuUR/Qwtp7QEhL' +
        '60rTAIAkLmOO2Ekjpl1DoSq10TALFnNpPX9Nu1x4NNV9cdLAALEpRtScATy3x8QJYBaljLAJ9lQqPS5MnsYyI8T8plgQAH6hLkKFyDeaNr9OMosc0dAG8eEbBBhsHIE/aVSzPcsoAKFmMoQV' +
        'AQx+67WVT1NlW1AKClNmMW3Ljx/xMWKqGeK0AG4hKhICwAXZDkgb+aQJ+VAE1eIeF8s4SR/cdW2TYB7NAE0cEZA4mwML5TXRlBQ4Y8AD1Z/S41doDD3HQHQyFCLrAD4Y6Nw0Yj8BB6OHJj3A' +
        'OjAF8b7R21enAQOEWXYuSc+lAH5c5S10ipFUTGdXgwPbzdAGxVxHbo/KbdYDnSmo+NGVAFvMv5QhALpschvs2d09HUADuMutMMc+x9azstuCh6FL',
        'JAiJAZJANJAOJBLJALJCPJHRJJULNbTSMeXZpbZheQbeaYdfkfk0eIxgPcitJcnKf0kgixjOgknMcgRghmjlzkSlkXZjiXggihXtiXsjZjiTchafhUqfezhLkhgVdXXcindf0hPuicYgiRcR' +
        'geiviRnidRfkLcecdrwjVwkXniddfjTakNUZNLZSGaaBdkAY',
        'AAHAAHABHADIAEJAGKAHKAIKAILAJLAJKAKKAKKAKJAKJAKJALJALJALJALJALJAMJAMJANJANJAOJAOKAPKAPLAQMAQNAROARPASSBSUGTVLUXPUYRVaSWbTWbVXcXYcbZdeadibdlcdndd' +
        'oddoedmeekfeiffgfgefhcfhbfiafiYfiYfiYfiafjdfigfikfhpfguffyfe0fd0fc0gczgcxgdthdohfihgchhVhiNgjGgjBgjAgjAgkEgjKgjRhkYhjfhjkhiphhthgwifwifvjfrjfmjg' +
        'gigaihUhiPhjMgkLgkLfkNgkRgkWhjbhjhiimihrjgwjfyjeyjexjdujepjeljfijgfjhciiaijXijWhkXhkYhkahkchkfhjihjlhiohhrihtiguiguigtigsigrigpigmihjihhhifhidhj' +
        'chjchjchjehjfhjigjkginghqggugfxgeyhdzhcyhbvhcqhdkhefhfbghXgiVgjUfkUfkVekXekbejfejjfhofgsgfwgeyhd0hc1hc1hcyhcuhcohdihfdhgYghUfjSfjRekRekTekWekbej' +
        'gfikfhpggtgfvhdwiduidridnhdihechgWghRfjNfkLflKflMelOelSflWfkcfjifioggthfwifyiezjeyjdwjeujesiepieniflhfihggggdfhafhYeiVdiTciRbjPajOZkNYjMXjMWjMVi' +
        'NThOSgPRfQQdSPbUOZWNWYLUaKQdHMgFHiDFkBC',
      ),
      register(367.4,
        'BnxyjNKSqy/0xwpvBnmaTJYVVk5mulxvBikYRHQXPinjoe5nCigZTILVMikkpc1nDkbYSJKOIcjqohmmFlYWXFIQJfiwrggtIlZWXDJTKclxqhjrDjYVVNINHgfunelmEibYTGKQHekomfnl' +
        'EgaXQFJRJgjlndtkFfaXRELQKhknqgtjFiaWRIHNHehpmgmkDjZVTQILHcfvjflmGkZVVEIOIiizjhkqEjZVSKHLHcjrnhnmGgZVNGGMKckfte1mGgZVNHFLKalhxhumHlYUVRDKJZg3tlhl' +
        'JjYUUGENJci4ojklHkYUVIEMJeg4sjhmHjZVSMEJJVktxoqoHfZUNIEMLXjhzg0nHhaUOJDLLWil0jwoJlYUTMCLJbf7vmhmKjYUUHDMJZi5rllmHjYTSVDJJYf0vnjlHiZVRKEJKVkvwpon' +
        'IhaUPKDLKWhpyivoHhZUPJDMKYhswlrmHjYTSVDJKYe4smgkHiYSSVDIKWe0snjmHhZVRJEJKWjxunonHgZVOHEMLZgpvi0nIiaVQJDLKXgywmsmHjYTSRDJKXf6tmimIiXTUKDLJae5tlin' +
        'GiYTROEIJVf1xonoHfZWPFFNMbhs1iwpHfZVOEHKOZkm7jtpHfZVNFFLOYjq6jurIiZUSJDJKVj7yrmpIiXSTMDKKad4sjflHhYTQMDIKWfzxnknIgaWRGEKLVit2mypHfZUNHENNXin3juo' +
        'JiaVTIDJKTl6zuqqLjZUVLCLLXf2moltMjZUWJCMLWh2mnryIiYTQMDIKTix0qwuIdYVLEIJPenc7qttIdXVMFHIOhld6mosIfYTLHENNahqyktoJhXSQRCJLZd+xmhnIfYUPIEJKYj0ymnp' +
        'HeZVMFFQNdhq0hpqHeZVLEGNOcir5hosHfZVLFFONahxyhqrJiYUQHEJMTpywpltIfURNUDINShswnirGbTPLOEJNPjoqpgoGZXTIEKQTYmt2kvxAZZbPTldk004/yx3AXcaZSZUjt26/xzm' +
        'ARlZiPfp3tz78x3u',
        'A3jQLlE3uoU6y9xoA8jOJezjtoD2l6CZA7jIGaqXok8tXxBKA5gC+TjJhh0lMru8A7c/2Ld/celc2hqmAHbCwGhBfglR1gwpAMbEwIkFjkpT8k2yADcD2KjEijod/k1yA5dD3QiDfeod+jzx' +
        'AzdD1QgEbanZ8fxvAxcCzPeCZYlX6drrA0aAyMc+XZhV3domA8aAwJdAZdhV5fumAFaCwGfEchmZ9k3tA4aBxMcCaijb7hzqAwZ/wMXAVhdY1cskAvX9sJU9RgXSqUiYA6W+sFYAUkaQtVmb' +
        'AIYBuDdFankU1izsAFXAuCbDYnhWvdwmA3W9uJX/UlbWrZrdAvX9uKU+SjXVpXoaAvW9tIV/SjYVmWoZAAW+sBZCWoeSrasgAIXAtDdFZqiR1jvoAAW+uGZBWocVxdoeA2W9uMX+UmZXrala' +
        'AxW9uJU6QiXWoZhWAyW9vIW8SkaYramZA7W+uFZBWrdVwbseA9X/wLbDYufW0fuiA3Y/xQbCZshb1jvkAzZAyNaAWpgd0ithA0Y/xMZ/WpfcxgqgA9X/vKbCYsgUwevhADXAxHdGbwkS0i3n' +
        'A8YBzPdGbvjd2l2oAzaAxPbEZqig2j9mAvZ+uNXCWmdcwb8hAvY9tMVAUlacoYxdA1W9uKW9TlbXnXpbA+V9uFYAUnePrYueA6W9vMYAVobXsbsdAzX9vMX+UmbarercAwX9uLV+TmaZlauZ' +
        'A1W9vKY/VpeYjbsYADW+uFbEZukIoh3aAGW+tGcFaumLtm9dA1V7pIW8TnYHranSAqW5lEP4LdRDsHkLApV4kCM1GSM+rBeFAtT2kCMzFVL/RBbBA4S3mCP1JbPETEcEA0T3nEOzIYNHWEZF' +
        'AuU2lCMxETKGV/bDArTzg/Gt+ND7IxP0ArQwe8Do6K/zBsGrAwMtc4Ag2J3Q7lxgA1IoVy6auFqCuRkBAzHmRr1UnBh9lHc5ApJkNrzOl9W8e+U1AdKkKkwCj4PBe/+kATNG/Rn7AmXAo05c' +
        'AWRBvZo6/gi1262b',
        '5At5ml5fdxcbdYiPWeOfeXTemddveJvgLkdhXWSTdUjagueMqgcVecMjgTfWigithOlilRihLmiWcSihgnjahihWeNYdMhgdohYijfWeSRhXadWrjZykGsiUcjaSfTbdTmigogadiYNkiLli' +
        'edo5hg5jglfqVcOeecrfTteNnbidWcWJPZAhqHv5Ll5HU5AT',
        '/ZN/aO/bP/cP/dP/eP/fQ/fR/gR/gS6fU1eVxeVsdWndXicYdcZYcaVcbRccPccOcdNcdNcdOcdQddSddUddXddbddfddiddmddpedrfdtfdvfdwfdwgdwgdvgetferfeofekeehdeecebce' +
        'XceUceTceSceTceVdeZdeedejdeneeqffsffugfvgfugfsgfpgglggfggahgVhgRhhOigNigMjgNigOigQhgTggWggafgeggigglhgohgrhgshgthgshgpigliggihaihVjhRjhNkhLkhKkh' +
        'LkhNjhQihThhWghZghcghfghhhhjhhlihmihnihnihmihkihhihehhbhhZghWghVfhVfhWfhXfhZfhcghegghggjhglhgnhgohgnigmigkigiigfhgchgZhgWggTggRggQggRggSggUggXgg' +
        'aggeggjhgnhfrifuifwifyieyiexifwifuifsifoigkigghgchgYhgWggTggTfgTfhVfhYfhafhdghgghjhgmhgohgphgphgohgmhgjhggihcihZihVihRihNjhLjhJkhKjhLjhOihSihXhh' +
        'eghmggtgg0hf5hf9if+if+if8if4ifzhfsgflggffgafgXehWehWehYehbegefgifgmffpgfrgftgeufeufetfeseeqefoefndfkcfibffafdZgbYgZWgXVgWTgVSgWQfWPfZPecOdgObkPZ' +
        'qPXwQU2RS9RQ/RP/RN/QL/PH/OE/MC/KA/HA/DA',
      ),
    ],
    [ // o
      register(126.6,
        'Ajakpqpy4utx59+/2y18x03///+y337/367+/0679436AUcceppp02ow4///722y4tz+///88/+3//2//8/6///5APRTbfknuwpvx///84x19x5w////5x779+/z442428//AOPTahepsxst' +
        'z+78/60tv/t47////zz89/822//8///9BONSaddmptqqw516//uuywy075///xz10/86///+89//BOLSZcbkotpqx519/6qoqslvz1///2py68/62++/////BNJSYZchmqmqy213/3rqsqkv' +
        'y+///xu3//8/8+////+/BOIRXYcgmomqx00090nrpwloy3//9xtz////9///8///BOHQVXcemnlotzyz/yopqpmvx5///0/58957w9+557//CLHLZfXflqlpt1z2z/omn3ru2////8vv0///' +
        '+67/////DJHHWZWiknlntzy1uzoihpfcms////1x7////67/////EJFJVVZfiolnt0t0zykhflbahl9//2vx6/9/997+9///FLEJSPedhnjqzx0w9qfglaacj5//8x24858473658///FLFH' +
        'TModiplvy21u3pjipcYfj5//vsy/+9907+576///DLGJWPaainoryxxv/rhmjfdcfs7/4qrz////13699///DKGKYWgdijouv4xxxwjiipbaeh9//vow////388559//EJGISUXkiljnx10w' +
        'ywiggpcegi9//zow/78+051424//EJFISUWihlhmt0vuuugedlZYce5//x7u/84/4/5734+/EJFJUQZffmhqs1vtypfehgaYef//8xo575/65w/489//ELFJUOedfniswyvu0mcdiZVZcp8/' +
        '/o268///69699///GLFHRLlhhojtw1yuxmgcqcacgy//09x////83/8/////GLFHRMagfohqxwyv3meajaYYbh//94u8/5/+765+8///FKEJSSWgemiqtzusxnfedeZUYc0//9tz/6//32/8' +
        '98//GKEJQPYegmjo0uxvwlcZdZUXXf9//xzy+///51758///HLEIPNgfhljpxwyutjbYeVOXXr9//lz75//9x688///6IKEHQKfkijkruvxttfcZdUUUa5//rx0////+//+////9IJFHPLgh' +
        'hmjryx2vvmdZjaRcat+/1n4/////3///////ELFJXTXefoito1qvtqeZYeTNTVq8/wpu////+/4/+///EJFLXOfcfojuqxqvrmaYcZTRUZ7//usy/+//33//+///FKELUOecflittvvwsjZX' +
        'fWRUXh//6ts5+///4597////HLEISKogijlssww1peZafTTWe8/7uv2/9//4+///////JIDKQOmkijnrztywncajYUXet//uux/+//86//////8/IIEITKodijmsu1z0tkddrYUZe//7t0//' +
        '///8////////EMFJcTYbimkppxqwxsgZZmTPVYs//0uy/////9/8////FJHHcUXdimjpoyqwvqfZZgTLVYl+/3ts/77///+9////EJFLYReehnkutyy13tmkqkhery//0t3////0089++///' +
        'GKEIULjghimqvuw5qcckYTTYo/82ww/5//75////////KICMRUgmgjmpvuxynbgjWQVcy//v//88/90+7+//////JIFHUKldhkkrt0zxwidjiWSWf9//1x////+6/+////9+EMHHaXWaihjl' +
        'nuqwrsfZakTNSZm/+/w2////52368+//FIHHcSXcgkhqmxqxxtcZceTNVas//2v1/5///4/7/+//FKEJXMecelhrsvxxwmcblXUXer///2/////3399////8IJEITLbkgjmrxt0xtcbjZTUY' +
        'o//5v5+///////////5/KICLRQcnglmpwuzvscbmZRXbz//10/+//846/+///8//JIEHRLihimlpzy0wwrgd2aSYcu//7y///////+//////FLFIVcPghlijyrrvrwfcThXKZViz//ox32//' +
        '/0//////GIHFVYMkhlgkxptttrgcUhWPZWl3575tx////72//+//GIGJUVPhglilysruvtbaVdTLVWq044xw/6//+v/8////GKEJSOghgjjnzsywpgXZcTMSYv19/w458//017//////IIEI' +
        'TMXkgjjpws0wtcYaZVPUh5v//y/6//70959///6/HIFHWLelfphv308x4smZoiRec00286944//53/+////8FKIFYZLofkglspysvrkdThWSSVf2u033440//7289+//GJKEfYKhfmfunstt' +
        'zqqbadYTVXix1/6+/98//6549///EIFMaPaaejjprvsyrocacXSVZo3x667/z+////+/////GKEJZKicghkssxu0pgaYcSQWfzw3937w///9/5////83HIFIZJecghjttzv2riaYeTRWfxw4' +
        '94/3///+649///72GJFIcJnbhmlw3900tsga5ZSag11/47/17//9659////8ELFMWPYXhhlmsutvvmbZWZROTcsx6075x1//7648////DMFOUUWYiiklsvrtymbXVZQNTap5yx106y//7353' +
        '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' +
        'dcgjbgnaeqacsZbuXawWZxUYySWvPVrMTgIMWEG',
      ),
      register(258.4,
        'QFIFYXplogYMNRpZjtlnz6ODSFWZnjrdXOJWjYktiy64MGPFTbnihdVSGgbXlkeu40LKMFQeuffcTNFdeSxfb0v/MJNFSilgdgTKFccercgyt1PFOGTjoifgUKHiWekalyu3REPHUjphefTM' +
        'HjUfjYm0swQDPHWjthcaRJMjTnha33vnQDRJXnokfYLHahWyigsx6oQDSIXmqkeYKHVlWvnhqw/pPDRFWkvjccTKNkZlnhx5upQFQEUjnleeOLKkZkpjoxv1QJRDQiqhfcLPHeYh0ktz4/QH' +
        'QERhoieaKLJmWjniouxyRDSHVlsjfVMHcjVvnsry/qPDUJTlonhUMF2eZ7jz202tQDVITlskmYLHnhYzosw5/pQDTFVmvhdbNKUmWv0mt71sRHTDRknhjeNIKiXqzhnu0vPHRESinhfcKKLn' +
        'Wtqfs21zQDSGWkvidXNIbkasnn44/wPDVJTkqliVMGshe4mp33/sPDZJTlomjUKGsfcvkl30/qRCWHWltkfYNJZqZppjv1/zTFUESjnijcLKKjYkofovtxPMVCOfqekaNMJfXatgk1y6OITE' +
        'QhnefaKLJeWhseo259RCWHWkuicYPIglbrqmz4/xRCYJUlpliXMItgfsjr44/qQCZKUlpljXMHqhfpmr458pSCUIXkwheaPJakXoigq58vTGUGRfpfjbIILiYimcmwu/OLVDOdsekYKMJcTa' +
        'qcmru/PHTFShogfZJILfVmicjzu5RCVIXjvicXOIjiZmjku3/tQCXLUkomjVLIpcfqir17+nQCYKVjqkjXLInfemjrv4/mRCVIXlwidaPJcjYmkhr1/wTFWFShojkaJHPfYqmfi0v3PJVDQe' +
        'uggZJJMcVgsepzw/QFWFUhplfZJIUfanlhi9v/QCXJYiqjfZMKmhgluuvz/rLCULWhokbSKNgckrpp849pMCUJWfoljWLMiehswn64+pQDZHYgpnhbJLYmhmvpq629OLfEQbmhiVGHQbVamn' +
        'h1z/MKoGScxifTEITfXbvlc71/ODsJVhllfVKGfhVivzi505OBjMXinmiWLNjbhqyo/7/oMChMVimoeSJLfYdssfz07nPBhKXitmhZMMigeiujwy+qRChIYirmeaKPihel2sn924SEiHWikp' +
        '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' +
        'vdYxcXzbX0aW2ZV3XU4VS5TQ5QP5NO4KN2HL0DJ',
      ),
      register(366.4,
        'AYcnxuico1wpnqwvCJLnlgSMQskoqt3oBJQZtfTPOxilor7tCISYshUNL/gnnlspCIQYojVNJueptspkDKMZlibJHhjgrmuwETIYqhaFIalZlnl0FQHXpgYELcmZnmnvGUHWphWDKdnblmmo' +
        'EHJYiaRIKifrumnfFHKahbPGLjaqkjpeGNJXjgUDLflilqlqIKEUrZUFRcpayfoqHNGVqdTDNhhjjhosFLIXhbQFJfcvakrpGJIXmYNHIdW3gktmGJIWmZOGJZZzimtoITHVlhSDLbj0ikor' +
        'JPESscRFMgiyigmpHcGUkiREKef2ggqrFIHUgaNJJgctmfqmGJHWkYMIJddqodrnGLGUhaPGJZdnmepoKVESpgRFNdg6oknoIVESniSFJgcypipqGQGVicPGHfdxjhnqFKHUgZOJHdesolnk' +
        'GLHUhaQHHXdwmnmjJYGUniSDJZj/nriwLPDRscRGLah8knjoJVESmiRGJfb/nogrIUGUjgPFHaf+koknGJFTfaOLIbfrklkfGJFTfZNLIbgtllkfHOEThfPIHYg8kjhkIXCSjkPKJbh6njiq' +
        'IQEUidNGLcl0kjikINFUfcMFNblrkilkINETfcMGMbpmljojMZDTojRERbn2rofpNOCRpdSINUo5rqkqNSDSxeQFRYnvopeqLaHVlfOCQa4nooikMYGVmfQCQYyoomfkNQCRueSIKQqrmkhi' +
        'PODRqfSGMRqunmgjQQDStgSFNSqrmmdiKWGVjbNDNb8grpljHNFTlYJHKXzasrrfJVFTidNENX5eonikQQDSugUENWvunndnOSFUrjSDRi0rqobsLdFUjcSDMe2mpngiGNFUlYOHKlqhrimh' +
        'GQETgZQHLgufvgjjLoEUleUEOi1trkdnLaDVljUEPmzvvmksLbDVlhTFOoxztlioJbDVjeSGMtutulmpEPEVgbPMRengyhyoCPHZnbROWjjqyfwoASLdupYVdkmrypzyAZRf3umguuwiw3/s' +
        'BOKdsolRsprj4vrs',
        'ASSnewPHIlMa3AK4AUTue0RKNpRf+HI4AZWyk8YXf0irRXDtAbdzyCifr213bjGwAci11Jplz7BGlwN4Abj52Qst7DGOwFY+ATk+6Tw3HIJQ2SiMAKjA7Sz6LLLQ1XkQATj/3V25LNNOzZmR' +
        'Abk/2a53JMPQ7dnVAal/4b64KOQVEfpWAYlC1a67NSRbJfuWAOnGyZ+EVWWmPkBjAPmD1W6AQRQdFY1VAakBzY53KNLU7RvRAblB0b85MSNb/X1WAbmD2c+9PXQkGe3bAYmF5b/BUaWiMk6d' +
        'AOmG4ZAFXbZlOo+gAZlE2d+ASXNrGg3bAcmD1f//PWGyBe7dAcnE2fABRaIzHjFiAbnF1fAEUdMzJkCjASnH4aDMbia0SuGnAPnG6aCIYfUzRsDjAfmE4hAATZNtMkAhAenF3kCCVfNuOmEp' +
        'AeoG5kDIakSzRrIvAZoJ8iFNgna5X0MyAOoK8fIRkofEc7U0APnI8dEMdjVDWxMsAblE5hAGXePHPpDmAblD2i/FScHJKk/jAblE3iAGSdHMLlCkAblF6gBHUfLHQpEnAblE5fAKUeICRoDk' +
        'AckE5gAKTaGFOm+jAclE5gAKVcGDPn+kAbmF5hBPZgHCQrJnAToJ6hHdfqNHY2UwAOqN7lOllwcSlIjDAOpK8jJeiqVLgBf0AanG8kESflNEX3JuAaoI9mGSjtNGZ4HwAOsO+nPyt8kUvU5R' +
        'AOtQ8qTzw+ldzZ4WAPrO6nOzt9ikyZ1VAaoH5kDGgwj8Ux3jAcoF6kDNfop8a5ErAXpI7kFQithBc69tAMrM9lKkp1XKnQsFAJqK+jHZkwJJfBV3AaoF6kCLforBX6LqAdpE4lDLfoq+b7Kp' +
        'AepF3kDIemm+U4FrAgpE4jCGckj+P0DpA9oD4kAEbjh5Ny/iA5oB2j9AYhe3Kv8aAuoB2j+9Xse8Kx8ZAkqC4mCAY1k9O6CjAjwGAsHLe3s/mDRuAn4LNwKYiA5B79n5AyCNUAHVkA4iN0tP' +
        'A/g47U2JSnohT4t1',
        '3Ao3Je3QR2VJwYOlWebTUYTIeVZ2Zf3gefflMeeXdbtfZ3hZzeWckcTgSffczdW3gVmdlUiVWgQkfezdLrdZZkWOkZVhNhhfvdJubMgdXbfJjgaqgSjhdUoVIoSRpXcpRbpSNmeHnNOqdgkm' +
        'xcObicMvfRtafnd2fQrdYbpOarHbpKfjVpWa3XP3RN2BNhAS',
        '/HK/KK/MK/OL+QM8SN7UN6VO5WP3WR3XS2YT1ZU0ZVzZWyaXwaYuaZraaoaclZciZdfZedYfbYfZYgYYhYYhYYiZYiaYicZidZiiahobgvcf2df8ee/ed/fd8fe2ffvggnghfgiZgiUgiQgh' +
        'MggLfgNfgSfgXfhdfiifiofhtfhygh1gg4gg6hg6hg5hg2hhyghthhnhihhichiYiiWihThhThgVggXghbghfgijghofhufgzgg3gf5gf6gf5gf3gfzfftggmhhghhbhhXihUihSihShgThg' +
        'VhgZghcghgfhkfgpfgtffweeyeeyeexffvfgrfhmgighichiYiiVihSigPifOifPifQifThgVhgYhhbhieghhghlfhpfgtefveevedvddvddtddrddoddkeegeedfecfebfdbgdcgdegdgge' +
        'igekgfngfpgfqgfrgfqgfnhfjjgekhalhXlhUmgQmgMleJldIlcImcKmdNmeRmgVmiYmjamjcmkdmkemldmkbmkYmkVmjSmhNmgJlfGleFleFmeFmeHmfKngOnhSniXmjbljgkjnijtgiweh' +
        'wegufhohiijjbljXnjTpiPqiMqiKqhLqhOqiRpiVojYnjcmjfkiljhrhgygf1fd1fdzfdwfdqgelhfgjgdlgbmhbmhanhanhanhangamgamgblfblfckfdjefidghdigblfapdZtcXxbV1aS' +
        '4ZQ7YN9XM+XK+VI9UG7SE4QC1OAxLAtIAnFAhBA',
      ),
    ],
    [ // u
      register(129.0,
        'BLLakuen1pnsv43xxy135///1////+3//////834603+BMKYnibl4uipuz70uw1z//++w5//////////////6598BKKYliak0wimtvxvpt298///w/////////////+07///BKJZkjal1vhl' +
        'tvvuprxy5//419//////8/////3+6479BJIchrbm1sjnvyvunrzx9/646/////////////////+/CJHhehhlvnlrwzuntys3/90s3///////////93/7////CKHhcdqkrllyyywmtuv7/2uw' +
        '7///////////+//+9///CJHdaa2lukovvyrmrx26+wr4////////////6//////7CHGdZZzltlqvwzrmswx88ss0////////////67/////6DIGfabyhtmnwtwskqtw86uoy////+///////' +
        '9///////DHFafdljpmqpqtwrzwv15put20z04z23345243243554EFGXdXsnunw534wtvx3/xqp0/////+//////6+/////+FDGVcUtosnx493141z+/4xy+//7/49//////////////GDHU' +
        'bUuktmwx01ywuv29xtsx///574//////////////EEGWdYlfvxpz/42tq5x/6xzy9///////////////////DHFZeerfqpns631rwvtz6unut9//22/2////////////DGGXjkghvjqu243v' +
        'rsxy1xn0u8//+/368///////////EFGZeYogppot50zqquwyuhroz///72y//////7//////GDJUbSdrkmox3vt0vr3zoyt3///+89//////8///////JBIZdabthnpx3yvs4z4zmxv5//58' +
        '6///////////////ICITZUdmoomt4t0o0u24vsv2////////////////////FDHWdWcmlrkw303tqs73/o6u4////43+////////////EFGZeaZmkokxzz0pmuy2/qysy///6083//////3/' +
        '////EEHVbWfmmqku5x0nxr0yvhvs4////28//////9//////GCJTbTbmmnmt5qtl6owuiokq7/2/zw//////////////ICJVcTasmoov/sry0p2vftox//04y6//////////////HCITdTin' +
        'nqmz6x4mxv02zk0w9//6/z//////////////EEHXdXaokqkt+u9pxrw3wry4///615q/////////////EFHYdZaokojv5s1ntqvytjury9/7y6s/////////////FEHUdTlmlrk1zxwnsr5u' +
        '0gzu///06r5/////////////FDHTeRinmqkyxtvksp1rsgrp4//33u+//////9//////GDHTdQfonqkx0syjypyspkts4//47x+/////////////FEGUeSkolsjx0wynrp0vvhyr2//24x0/' +
        '////////////FEGUcTfplqkv2u0mwptwrlvry//1zzz/////////////FEHTeQlnmrkxxtwmpnzqtiroy//52w6//////9//////HCITePbqmpnv3rvpwlxrixnr8/33yx//////////////' +
        'ICIUeQarmpnu7qvmvkxqgumr7/52w1//////////////HCITgQfnnsmzzwzntp+uxlyt7//22r//////////////FEHVgSinlskz4y0qto/x9h7t7//36s2/////////////EFGVgTfjkqk6' +
        '3ywrqouwvf6ry//5zq////////8/////FEHUgQillql1zxwoso2pwhvq3//01o//////////////GDITgPdlloly1tylwm1nljpo0/8zvx//////////////HCITePbnlolv5r3lxnupgonp' +
        '3//900//////////////GDHTdRhmkqku6t4morrxqlwox7/xyq+/////////////DGFbfbYojnmyw0xpskrpqjkxpx//23t+////////////EEGcfaaplnmu5wwprilsnjjsot//x3q9////' +
        '////////EFHbgWbnismz6sxnokosmhrppy92pvu////8/////+//EEHUfQflkrm1wxynklynuiwmv//3zy//////////////FEHUiPfjlsl5xzvpkpwoyj6r4//x3o//////////////EFHV' +
        'hReflpozw1vqpun1qnzv06/4sv0/////////////EFGZgUdemnpx1wsqipm2omxvu6//rv0/////////////EFHWgRdflpn3y1wpqsqyto9u64/6wx4/////////////EFHVeRlenosxxwwm' +
        'qusvrn1t24/3v2+/////////////EEHUfQjdols/xtslkuqsjlttz5//zx//////////////EEHVgQiemopxzxslkyqyoozw27/3x37/////////////EFGVdQldons1xwsjjrprlkur0//6' +
        '0///////////////EFGVcRqcnnszz2uklntpokwsy5/60v9/////////////EFGWaSldoot1xxumjoqpnitov59/vv8/////////////EFGWaTjdonqwwtsmhqrqkjpov879ww///////+//' +
        '////FEGWbSlepmsxztsqmtxvmxtw2/6/52//////////////FEFXbSgcpmpzxvtolvwxroyx6//9////////////////EHEbdZUenuo0x9xz98y0vs1+////8///////////////APMggfcg' +
        'v0x2/04z0yx51m////567////////4//////BGSllkhf1723z01/r/75/u3+yzy93u23/789/823/386',
        'Acq3gwLmNx9UvOvLdxKUvZDnpwQimBkBo/kD5f8IhvNrAbpyfnIiHu4NmCp/Si5MpkCPcqqbjvs/pAlJ1Y6KtUXzAbpxgiFgJs2Jg/k6Pg0Ljy9FOiBXpaxsc9RK5OBGrNgyAbpxiiDiOq2K' +
        'iBl8Ri3NkyxALdIbvb3OfyNWWARR0NoMAcpyjUAjNq2JlDkAOgANf0zJJVMVwb3Nj3MNWRcZ6LcFAdr6nIAqUy/PyUrPZnQTl/DTbwR0ts4Sa4RAJbuTDyZHAhtJtLExc8MYMiVerNcLpAZe' +
        '3sGb8NtbEy9b6ZTjBf7qAlxQzR55tLbIfPo2Y6Yll8EexmxT6F2hEz0cxKht2YBwAo0T5WrB3VnOqVzHkEb+yKXqAlrIjgziTtkZxRm8fCD1Aq1X6X3C0VlLuXxIjDY1lKWoyhUCCmndQ80v' +
        '5VH7wkaDAr2d7c+BxZgL1mtPvHtnWRf0rhUFCsmaOD2sZTJ+xjbNAt6d/mBRFl9P5pIU7bvkGSn3miNFDqkXME3l2PO+spi1Au8dDqLZNsEqF0RXDn5zQf4GzoLIBWkCD36f/VbwVxnlAu8d' +
        'CsQbLs9mGvNeEm6qQf7Kh+BW4DMFB94mFoEeNJddAv7eByucEq7iFlFhGh0SJgxMRw9ZN/Qde+5W6yScN9JjAt5Y/1pX9M3VGf9cHQtK3ZWDOoVEX+KgmHzQsAPy7oslAr2P4sgNyGqFQCoD' +
        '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',
        'ASWASWASVASWASWASWASWASWASWASXASXASXATXATXAUYAVYAWYAWZAXZAYaEYaKZaPaaUbaZbbdcbgcbjcbldcndcodcpdcqddqddqedoedneeofesfeugfwgfyhf0hf1if3if4if6if7jg' +
        '7jg6jg4jg2jgyjgsjflifeifWhePheIgdCgdAgdAfdAgcAgcAgcAgdChdOiecifnjfxkf6kg/lg/lg/lg/lh/kh/kh/kh4khwkgnjggjfYifShfNheKgeJgeLgePgeUheahfgiflifrjgxjg' +
        '2kh6kh8lh9lh7lh4lhykhskhmjgfjfYhfThfPgeNfeNfeOffSgfWhfaifeighigkjhljhmjhnjhokhpkhpkhnkhljhjjhfjhdihbigaigaihciheihhihkihniirjiujiyjj0ki2kj3kj3lj' +
        '1ljzliwliskiokhkjhfihbhhXhgTggRfgRgfTfgWggaggeghihhmhhphiriiuiiviivijvijuijriinhjihicghUfhMegEdgAcgAdfAcfAcfAdfAdfBdfFdfKdfQegVegaegefhffhgfhfgh' +
        'dfhbfhYfgUegRegOefMdfMefMdfOdfQefSefUefWefXefZffcegffghfgifhifhhfhfehdegcehcdhdeheehffhffhgfhgfhgfhgfhgfhhfhhehiehjfhlfhnfhpfhrfhsfhtfhtfhsfirei' +
        'pehndhlchibhfahcYhaWhYUgXSfVOeUKdTGZSCV',
      ),
      register(257.8,
        'AOPXehtmpVbjsvqp/zs/87AULgmo5soYhmu4s1/0m/9+ATLWjq/1ngkytxz0/z0//wBQIdmq1yifhzt2z+/z95/oCPGWipsuifdst/q6/32+/oBQGUelqqkbZjw4r9/xx+/2BQHVZvqjnPed' +
        '0/j4/49///BQKWZprlzMcey/m097q/5/BRLYYqsktNqaz1m4/8r///CPGYbqnqdZTdtys0/x3//sCNFVbsmlaXOhny3+9w///xCMGTapljbWOdm12/9w/8/vCLHRZhhjaSQSrxi0/jw/5uCN' +
        'JPWigdbMPOsyc6/mz589DLGRZjjgVTLVjym/0o+5+rDMFUYpkiXZNfpk2/sw/965DMEUZolhXXPbjrx/rw///1DLFSZjjhXSMUjqo/tl6//uDLGRZiigWRLUkpl/rh46/qDLGSZjiiYSNUmr' +
        'p4xgz+/qDLFTYmjgXRLZlv1/ur/68yDLFSYmjgXRJZk0v/qj/17qDLGSYljgZQJYj1t+sm359qDLJQXgfeeNJQmqhs4gt419DKIQaghfVQITj4fwray3/hELHQYkjdWQHZg0p/li+z4mCLHR' +
        'XmjeUWLmknv9pq/24wCLHQYkieWTJekpq/km/1xsDKIPZjigYOIVn3h3tez3/kDLKMWdebcIMNnofx/fmzyvCMJNYefeaNLPkqeuxcr51vCKIPZgieUQLUl4g/rd225lDMHRXlkgUTJikpt/' +
        'sq835wCNIRXkjeTSKgopp/pp753xDKJPZhkfYNJVk1g/ui05/nDKLLYcfdaJLPlmdyyio624DJJNZfjdUNKTj0e/piy14mDKIPYjkdXSHbhxp/oo/5xwCLIQYklfYRJdlur/qq/5yxDKJPZj' +
        'keXOIWk5j/tl363pCJJNZeidVNNSiqb/qgx3/lDIKMaejdVNMSltb/pex18jDJKOZhjdYNHWm3f/tk400mDJLOYiieXQHYo4k+rm71ysDINOYhhfWOGYf4g6sh9zykDIMMZdhgUNKTivX8wf' +
        't2/lDJQLWcdfbIJNlnb30mp06zDIPMYddjWPISgyX3vew43rEINOXjhgYQGbexv2rl/4zqDJLOZikeYPHalxv8tl92znDIMNZgifYNIXk7l4uh31zmDHNLYdgfUMLUg6ivueuz2mDHOKXdgg' +
        'TMKWf4ouxgw25oEIPLYgjeWLGaj0txul50xkEIOJXcggWLIVhsnu6sv5/rFJRIUZdfaHKNgcsqrqg00yGNXJSbkdZDTKjYqn2md3vqFPWJSbifZEULhXns5jextpDLQGUbhiYMTQiatq2lft' +
        '2tDIMHZeohYQbWks2z7v37/0BKKMWnpoiZYiqw69wiuu2lBJKOlkx7ihnhr2r+4px59zBUcKdl0wvfvhrwv/5rm74yBGmObl+tmflssvsw6vivw8',
        'A+wsNb/gBFYbCRgyRy/HjQAAypNjNkNEchESvxd13OrcAGxmLpRiOEVkEU1yn41ZFfAHtoUmLoMEUgAVmtn6scIbAGrrRhIkHCVWzTZgVmXE6BAGrtPfIiGLXZ6RTDOdV8N/AHv0SiQpOZfz' +
        'EcLDuYGyz9AEx6XpVxZho5JrRMvaBz/sAFv7YtYzif64OzLYnhr+GDALs7ZxZzfd13SBCiNhnNeGAJp4XrWvWTppF5uREMktdWAHo3UnStTOolCxnD/FEsRcAIq5TpRtVQrnEnkB9GCq+pAL' +
        't9Xxa2dd78X1PwiwsXt4ALq9Zya5df44Y4EkOTiQm/AHm4WwY0YastA32nEKaGb1AHm2UqUwSQol90efA8C7deAIn2SnQtPOoi+leN8zC2ceAJp5UqSxUTtnHpoDF9L+TuAKq6WsV0XWvrKu' +
        'sBPHOEZ0AJp7XuW1WWurLyz9QJQFgyAJo7WtV0UUroOx29QHKAduAJo6UsTxSSqnLl3IMIH7UqALq8TvTwXSwqNdDOQVJ0MbAMs/Z0Y7ee20dyLTheuY1VALp+a1b8bfz0ZBJTbZqQtCAJn9' +
        'a3c8diwyREJ7ZVHTtBAIn9a1c8ghxvTJH7cTKZ3CAJo8WvV1WYwsSc4CXLWE64ALr+VzY0Wa40VpabVffIc1AOtBZ4d6ghB8hxdkltxa4EAMq/a1b9fj56a8NkbcxbzPAIm9a3d+iky3UILH' +
        'baQaqNAIm+c4fCnk41ZSJKpeYx/HAJp9ZxY5ec3wWeCLTTdGpBAMr+YyY2ec60ZlNObdhFfvANrAd2c/kl+7jsSOinuqEjAKo+d2d9jk25fFO+bj1h7XAJn9b1c6fhzzbEFCYapb2JAKo8ax' +
        'Y5bdzwXdAPRViT0FALq9cwY7df3yXgDSQYgU1NANsAh0fBknB7frO6cm1qKjANsBj2jCnoB+l3O3fp6pKgAMrAj2jAnn+8nEK2fo7mHbAMs/j0iAlm97mKI9dowjEcANuAi0jAlo/+mmJPZk' +
        'tlBgAQxEl7rDuvOM0IxItTK4ZhARyFo+sK11OP4LuJ0QPAefAOuCo7pGwwEIxYrItzO1VmAMrAl2kBppA7qQK1io6pIiAMs/jyg/lm+4lEGvamvkCjANu/kygAlo+5m7GxYpumAqANwAlzhD' +
        'or+8qBM2exzsIxANvAlziBmp+6q9S0gyxpIrAMwAjyg+kn+7k0PzWu3mFpAN1El1jArvGIq+UEU64sKqAN6Ho4nK39NT0UZSgOm1Y4AN5Gn3pJ17OS0TXTnNi3V1AQzDj1lArwMLvHSRlGJt' +
        'S3ANt+awZ8glKChAL4kpDXc6AIp2UoRuRThGx/S7mr2Mk+AGqwXWTk09kHtQWSsuFMj8AEssoNo+v5rPimZBq2EJk9A60xwoc07sOcWiW/V89vqB',
        'KAhKMPTTMaZIXbJKWNKPOKQMKTOadOmjJjkIQaRLWQkfTwnJppOdhLafMagLkjKmmNglORaMbgSnmT1nOyoOflZKXTPbPkfX4nW2nWhlXRYNieTukPwnJlmScbMebJlhPohVkgMYbYLWPYYc' +
        'rhVsjRkgQbbNcaNkgRecYKTgKXZKZcKYgcdUmiOibUNAZKAt',
        'AOFAPEAQEASDCTDHVDLWDPXDTYEWZEYaFabFbbGbcGacHZcHXcIVcISbJPbKLaLGZLCZMAYNAXOAXPAXQAWRAWSAXSAXSAYRAZRBaQKbPTdQbeRggSjhTlhUniUnjVnjVmjVkiVgiVchWWfX' +
        'ReYMcaJbbJacLbcQccXdcefdkgdpidsjcukbwlZwmYwmWtmWpmWmlXjlYgjZdibbhcagcagcagcagbagbagabhZdhafhaiibkjcljdmkenkfnlgmlgllfjkfhjedifYhfUggSfgSfiUfiXfj' +
        'bhjfijijjljjokjrkiulhylf1me3md4md2mezmfumgqlgllhfjhZiiSgjNejKdjKckLcjNdiQdhUegZfgfgglhhrjgwjg1kg5lf8le9le7le2mfxlgslgnkhijhcihWghSehSdhUdiYejefj' +
        'igknhkqilsjluklwkkyliylixlivlislipkimkijjighheghcegcefcdfddffeggfhifjjgklhlniloilpilpilohlnhlmhlkhljglhgkefkZelTdlPclNblMbmNblPblTbkZcjgdllelpfl' +
        'rglshmtiltilsikqikoikmhkkhjhgjfgidficehbdhbdhbdhcdhfdihekkfllgmlgnkgnifneemYdmRbmJanCapAaqAarAarAarAbrAbqAbqAbpAcoAcmCdkHdiMefSecXfZcfWggTjgSlgQ' +
        'mgPmgOmfMleLicKfbJaZIUWINSHFPHAKGAFHAAH',
      ),
      register(369.2,
        'AQYpmhRXfjmXaldXAOZiyoabp676/1/8APTgolYTZrpese/1ANWdxjaSX0npus1xAMZdyjbQW0mjwl8vBMZbvleQUumgtf+yBMXarmaPStliqey4BOVZplYNQznmshtxBQSXqnYNP5ikzmru' +
        'BNSUtiWKOwijzonvBNTbkhTMOwhjscsrBKScmdRMNvdp0f8mCIReldPKPwct2d4kCJPbmdVKMrgozgrnCLNZifRJMsenxeoqCPLWmiTINpfn6jopCNMZjeRIMrep2hooCKNahdPKLsYsyern' +
        'CJNakbQJMwXwyhulCKLYidPJLrXssdrlDQJWlgRHMrcsxjppDQITpdRGNyZw0jknCRJWiePJLtYzmhplCKMZhbNMMtXwfbymCLMZibPINvZzkfulCLLXhcNKMuYxgdwoCSJUnhRHNwW6nklp' +
        'DTITneQGNxX6mjjoDUJUifPGNvczmiqmCMMZhbNKOufrmdwnCMMZhaMIOtipndumCOJWgcLJMrhometmDUHTlgPHNsj1njkoEWHTlfOGLtl1ilknDRJWhbLJKpqqihpkCMLYjaMINnzkrhvn' +
        'CNKYhaLKNqxjrfsnCOJWgcLNMptkldwmCTIUlgOJMsrqkkpoCTIVidMKMrwkkgqlCNJYgaKRNo5ercumCNKYhaLNNo8eufrmCNJXhbLONo6ererlCPJWgaLNMq1ftgrjCPJXhaLMLp3esgrj' +
        'CNKYgaLQLm/breumCMKZiZMKMl6axjumCNKYgaLOLs/ZreqlCOIWgbLOKp7bqerkDQIWiaMKKp2cogmjDSHUjcOJKsueljlmDRHVibMKKqtcngljDQGWhYMKKnncndnlERHXiYMJJqlflfkm' +
        'DQIYhYMLJnkfldolDPIZfYLNKlmdlaqnDOJafZLJLkodnbmmDOMbgYMHNjudxelrCONchYMINixdudlsBPSfgZKKTo4hpaxpBSWggZSKgo6wtrwtAUZk5dXLon/pxvw4BOLZohegrl/l/01y' +
        'EHEcsZbSbfmjjqtt',
        'AUr8uUrvxbHOyNXeAWm8uTquxWBOuFb9Aaf8uTrwyVCPxEzLAeg/yZ164XIY9MyeAgkABf9CBwUuLp8uAhmBEh+EH1d0Ru/xAhoAFg8DI2f1Tz8uAfp/Ff8CK3dzT49rAbqBIf/GQBe0VADv' +
        'AasEHhCKUOj1W3J0AfrBBhAEMIdmSv/rAerABhBDJGbhStBsAdqCDiDEMOehYvEwAdqC+iBDOTdhUv9tAdqD+iAERWdkXzAtAcqDBjCHUZepa2EwAdpC/jBESVbmb0BvAeqD9kCFSTcle0Bw' +
        'AeqF9mEIVVemj2F0AdqG9mEJXaflm5I1AcrICmHMaehrt/O8AZsJElJPdckwxFSCAftJEpLOdWe2vGUCAhuKDsMRcUZGqGYDAhvLDuNTeZZLoHaFAhvMEuPVhgeQuOhKAevOHsRXmpkY4UkU' +
        'AavOJqRWmpic4VjUAfvNIuRUlmdezViRAjxOIxSVkiafxUmRAjxOHxRVklahvToQAiwOHwRUmobjxWkQAevOHsSVosclvYkUAevOGsRVmoclsWiTAjwNFxRVleflqUkRAjxOEzRYkcjknTqR' +
        'AjxPFzRZlfjloUsSAkyPHzTZoijouZsWAkyPJ0VZrnjrzdtbAkxPJ0UYrjhoxcuaAlyQI1TbrihmwZzZAl0RJ3Ugvqkozc3dAl0SK3Vgwtkr2e3fAlzSM2Xdyvlu5k2iAlzRN2Wdxtls5j2h' +
        'AlyQK1Ugumul2e3cAkyQJ2Titj5i1c3aAkyQJ1Thsj1l0c2ZAkxOJyRZqgflvbrWAjvMIwPVmbciqXlTAiuLGvOUkWZfoThPAitKFuNShPZbkPeKAitJFuLQeLaYhNZGAitIFtKPdLaYfNWE' +
        'AitHDrIPaHYUbJT9AhsGAqERVDSMWBT3AhsE/pCRSCPGT8S0AitDAqCRQCPCV6R0AiuDDqDQPBP/e6S4AjxFIrFOP9Q+k5Q8Am2IKsFKRzA+q6iCAwTGJp+KNzD2l6u9ACa4vj0LL5VFc6rq' +
        'AKl1xo1YaB4TV1gj',
        '4AbxfWwgQvoHtqFooGgnLYkKQdKRcNmlOzoP3qTtmMgkWXfLeiVnjLskFjhUVfOQcJbeWojLqkFhgWRbMOcNXcUlhNoiIefYRcKReIgfaqlFpiHggVVdJbeVnhKpgFmfMgdTheSngKqjGngK' +
        'gfVagRYdNbfSdiXchUgiWmkLplJtoJymS4pW4oN4gN4FSfAa',
        '/OF/RH4TI0WJxZJxbJwdJwfJwgJwiJviKvjLvkLvlLulLulLtlLsmMrmMpmNolNmlOklOikPgkQejRcjRaiSYiSVhTTgUSfVQfWNeXNdYOdZReaVfaagaghZljZqkZtkawlazlb1mc3mc3md' +
        '3md1mdyldvleskepkemjejifgigchgahgYggXggXfgYfgbggeggghgjhglignifpifqifrifrigrigpignhhjhhfghbfiXfiVfiSeiQejQdjQdjSdjUejXeibfiffhjghmhgohgpigqigqig' +
        'qihphhnhhlghhghcfhYehUeiRejPdjOdkNdkNdlOdkQdkTdkXejbeiffhjfhlggnggohgphhohhnhhmhiigiegjafiWfjTejRekQekQekQekRekUekXekbfjgfikginhhpigqigrigqigqig' +
        'phgohgmhgjgggggcfgZfgXegVegVegWegYegbfgffgifflgfngeogepgdpgdpgdpgdofdnfdlfdkediedhedgeefeegeegeeheeieekfelffngfpgfqgfqggqhgqggpggoggmgflffjffiff' +
        'gfgefgcfhbfhafiZfiYfiYeiYeiYehZeiaeibficficgjdgjdhjdhjchjchjchjcgjcgjehjghiihijiiliimihniinjiojipjjqjjrkiskiskitkivkiwkhylh1lg3lg6lf8le+ld/ld/lc' +
        '/kb/jb/ia/hY/fX/dX/aW/YV8UT1QQuMOmHMfAK',
      ),
    ],
  ]},
  // f2
  {lead:true, vowels:[
    [ // a
      register(261.6,
        'BMPNTNYdelmfcgjihzoowrBPTQbQVYbgikflpit0////BROOZWliqnsnnxumoz405vBVRMTVgmtulofjq041zw3sBcLOVdqlitoshrojqvty5lAYLUmZjofmr5rqlopurx/xBYKTYkjnslhm' +
        'ishpst887yBQLdQhemzwssxpmp6x/v9/AMTaSZig3njkyftqst3q1tCJHSUkalvningliyz2//8/EJEQMcimnonqftgyv2147/FJEWJaflohfbhimstz3//7GIDPLXflqlojgiiqrpv2//GI' +
        'DQLUflmjjlffjtqqv0//GJEeIZkprmlkqbrsruw6//GIDOKannokjkaeboqouw//GJDPJZhomhigbdcoqrw0//GJEaHafoslkfnfiqpty2//GJEZIadtnggileionnt7/9GJEfHWqllmeinb' +
        'jonnt//+FJEQIYfmjgfafaannmw///GJEiGbfmplifmghrooy7//FIFcIdmlqhkamefnnry8//GHESJYfjoijekccmwpr9//GHEWIYdopjkbmXfolmx8//GIEgIWalrkkbldhoopx4/+FIEZ' +
        'JXbsrgjcibclroy7//FHFYIXcpmhhasainqqy6//GHESJUdopjjevfemzu2///FIFUHVdhmgiblYhprxy6//FIFXIYehmiqgxgkqvx24//GIESJVbkpilZdcUjuoq5+/GIEYHVdkpjmalbfl' +
        'mry1//HJEcGVYirilWrednlow17/HKEWGUZhqjmfreiqqu97//FJFYGTbiohmbrcfsqv82//FKFcGSaimelYmedrpv10//GKFVHPZekfhZkaepsw85//FJEVIObfjembfeWnspt6//FIETJS' +
        'ailhwyifWqxwy6//FJFXHRbhmhqhkfcxtyw///FJFaHRaklgsgigcustx5//EJFYHTaimhvnmgdxyu09//EJFVHTakljtigcatuvx9//EIFbJTbijhthehctuwy9//FHEPLUdfjktdiag0ss' +
        'w//8FJFTHUZgkisgiecspuv7//FHFLMTfdhks/ajjoxqwx7/EIFPKVfhllxegcjruw0//7EJFTKPciiioecfXrqtv4//FHFPLSchlnsoYaUnps17//EJFWITcjnlshrbcsrqw+//FIFRKQdi' +
        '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' +
        '/oh/oh/oh/nh/nh/oh/oh/oi/oi/oi/oi/ni/nj',
      ),
      register(524.6,
        'CGIi0yZXp37CGIgnrfax+9CGIditqd2//CFKjntep089CFQsrrXvz//BHVnsoY0/9/DEap0dY0///BHgx1fs4/7/BHm664l//8/DDRoyihx/+/CGRblbXq/6/CEQciWVn475CHNceVNWz+3B' +
        'KKZcTOXt0+DFMciRNey6/CIKYaQLTr38CJIZbPLTr/6DELaeONZx//DFKadQOVu//CHIZaQRZw/7DFKZeQQZw//CHIYbPPVs/+DFKZdQOTq+/DEMadPOWt//DGKacPOUu//DHJadPOTq/+EE' +
        'LehPOWq//DFJegRPTo//DFIbdPNTm99DEKbfROSn//DFKbfRPSm//EEJdhTQTm//DEKdfRPUm//EEKegRPUl//DFIfgTQRj+/DFIeeQPSj/+DFIefSPRi//DGIdeTPQh9/DHIefTPOi9/DFJ' +
        'ceRPQh++DGKbdRQQh+/CFMZcQRRj/7DFLacRUUm//DENYbQUUl//DENadRUTl//CFKaeSTRk//CFMYdQURk8+CGLYcQRUn/8CFMZeRSWo//CGKbhSUSl//CGLbeRTSk//DENbeQTUm//CFLc' +
        'eRTSm//DENdfRUVm//DEMfgSVWn//DEMdfSUVn//DEMegSTVn//DEMggSUVn+/DENfgRUWn//DENggRVWn//DENiiSWXo//DEOjjTYYn//DDQjlSZep//DDVlvSfr3/8',
        'ADvOAfrQW02ABsX4YnGL6fAAoY6XgDy8bAAoZ7adQpCZABpe/echvFYABqjDXgm02LAA7gBQ9B342A+/mOQ9M71NA/99fNzm+4RA/+IiG8qJEvAEEMgE+0JcnAFLNgA68JfjAHVSoHABOwjA' +
        'HXUuJGMY+dAERLi5oVjGPAIYRrMJQX3/AKaSrMIRYyAAJVMjB66Eg/AKXPmE8+HnpALaTrKBGOtFALYRoIBFMgqAMYTqMGMRh5AMWRnKDFNgxAMUPmHBAJekAMXRpLEHRkIAMYQpLEIRlIAL' +
        'VMjD87DVLAMXOmHA+IZ7ANYOnJCALb6ANXOmIC/LZ2AMYPnJDBNW0AMXPlHC/KRvALWOkF/8IQpALWOjF/8ISnAMZSmIDDOaxANZRlHCBNb3ANaSmJDDQe9ANcUqNHIVjCANdUqOIKWi+AMb' +
        'SnJDDOd4AMaRnICBNe5ALZRmHC/Lh2AKXQlGC+JizAJWPkEB8HhvAJWNiDA8GhsAKXRmJGCOw8ALXTqNIER3DAKWSqMGCPyDAKVPmHC7Gs3ALWPnJE8Hu5AKWPoKE+Jv7AKVNmGC7Ds3AKVO' +
        'mHE9EcwAJTMkEA3+anAITMiD929ikAJUOjD93AynAJUOlD+3BhoAJUOkD+3AkqAHUNjB83/ioAGTLg+509bmAFSJf92x6QkAESId70w6MaACQFb4wu6QKAALEd2sr8aG',
        'GETGEQGAPGDNGMMWMZ2Lc2da2bY2WPmPMvcGeYRZYPylIUZMUbMpjMdeTYbNhgQYdNfeTkhPbdRaeQnlMbiQcgShhRegSgkQllNkmOYjOejUbiQYhNUhKcgRafQcfRiiOihPjkPcgRaePZbP' +
        'ieOdeQddRliNgeQmkLnkKmkLlkLnkLqmJunIyqI2rK2tS2ye',
        'AQdAObAMaAMZALZALZALZALYALYALYAMXAMXANWAOWAPVAQVARVARUARUISVXTVoUV4WV/XV/YV/ZV/ZV/aV/aV/bV/bV/cV/cV/eW/gW/fW/cWtWXhTVgTVlVWqXXtaXucYvdZtebqedlde' +
        'ebeXaeTZeTafZbficgqfhwhhyiivhimfibdiTcjQcjPdjRdkUdkXdjcfjjgioiiqiioiijhidfiWehTdgUdgXdfaefdeffffhgghggeggafgXehXehZeiceiefihfhjghjgijgiigjggjefi' +
        'bfiYejXejXejZfiefikhimiimjikiiiihfhhahiXhiWgjYgjbgjegjfgighihghgghfgheghegheghfhhgiggiggighigjigkjhlkhlkhkkhjkghjgfigcihYihViiVijYiidiigiifihchh' +
        'ahhahhZhhZhhXhiXhiWhjUhjTgjUgjXgjagibgiafiZfhZfiafhbfhcfhdfgcfgbffdgfggehheiheihehheihejielieljeiiedheZffaffcffcgfbffaffaefYefWdfWdfZdfddegdehed' +
        'ifdhfeffedfecfebeebeebefdeehfekgelhekheigeggeffegfeigekhelhemidmidmidnjdmjdmidmidlidlidlidlidlidlidlidmidmjdnjdnjdojdpjdqkdrkdskdtldulcvlcwmcxmc' +
        'ymczmc0nc2nc4nc6ob+ob/pb/qb/qb/ra/sa/ta',
      ),
      register(710.8,
        'FCgnnrz/CFjzfi5/BHlrhl//BHntjm//BGpxhg//CFsugd8/CFnxij//BImvkq7/BHgqig//AKimof//BJ0mnl9/BGrkmi5/BIgknc58BIhjtZ37BIikwZ5/BJjqqU7/AKgnoV+/BKexpR4/' +
        'BIeutSz/BKfqkT5/ALgxzU4/BGdq4U2/BGbvvT1/BHc1yU7/BGby0V19BGcvxW9/BGcsxX5/BGbsyX6/BGcp2X8/BFaozY3/CEcp5Y6/BFbp2X6/CEdq1Y4/CFavzX4/CFcm2Z9/BGff7Vv/' +
        'BHirua5/BHihra08BGiesc6/BHhm2b48BHjm0a39BGhn5a99BHkl2Yz/BIqm/Z07BHjkkVu6BGgngUx8BHnniXy7BGhgaXv6BIjmhZz6BIrhgh15BHhcdYx/BHnfkgw+BHniie0/BGjgbiw9' +
        'BHheZcq5BIhfbct7BHgeaar7BHhhacs5BIifbb07BHhaYbp/BIdbXao/BIkajju/CFmebnt/BJgmVdr8',
        'A6MkyfpEA1UrsgiJAyZyqje9Awaxkbg1Awaxiai2AzaymfmYA4UzvmohA5TzufmDA4TwoehAA5OslmjBA+O34fcQAAh+7adSADi/AWfWAFjAHUgWAHh/LTiWAJd8MOgQAHWEOLZNAHXIRQeL' +
        'AFXHWOdMAATDcIYHABYIaXeNAAaMeXiRACbMhapWAEbHiftZAEdGegueACgJeitjABiOijtlABiOjithA/hMqgqfA+gLxfqgA/gI2gsmABgG/hrmABfEJenfABfG9esbAAeE5bhRADdAGXZF' +
        'AGaEEbZUAEbN0g2bABcKsgzaAFePil7nAGeVdnBqAGeWln9rAHfUqo4hAIkRuo1YAKnMukwOAMnJsjuJAKmImftIAJmIjeuIAJoNmh0PAGoOph6TAEmLlc0IAFkOpc5GAFjQtg8NAGgNme4N' +
        'AJjPmj5RAKmRnm+VAKnRon/RAKpTrp/WAKqTqs+dAGoLgm2KABiBTUdFA+i9RQUnA8q2eRLoA6tvfXHj',
        'JYjJafoNR4TG0RJlQOdTMfUNnQPyVHWcHgWMgWMhXMbYKZeKnVKcdLkdNuaHZjJqcJheOajKegNbkLekNfhNhgNmhLjjNglOjjOfkOohLjiOLqEigNqeJbgLbjKciLdhLZhJcgLWhIViHhcN' +
        'YhJggMobJkcLmdKnbKkdMgfNgeNfgMkiNweJ4gH4kJ4YL4AN',
        'AaiAaiAbiAaiAaiEaiQaicZhnYhwYg3Xg7Wg8Wg8Wg6Wg3Wg0WhwWhsWhoWilXiiXigXheXhdXhdXhdXheXgfXghXgjXflWfoVfyUf5Vf4XeyYemYecZeXbdWcdacdebdhaegaefaefadfad' +
        'gaegafgafgafhaeiaehaffbfbcfYdfWefWffZefddfjcfnafnaflbghcgedhcehbfgcghgfhkfhoehsdhvchucgodggefagfZhfbifhhgmghqfhreipeimfihfiegiahhZihaihcihfhhghh' +
        'ehhcihbihbjhbjhZkhZkhbkhejhiihkhhihhfihdiheihgihhhhhhhiihkiimhimhimiilijjjjgjjekiekigkikjimjjljjjjjhjjgjigjifjigjiijikiioiirhithirhijiiZkhQlgLng' +
        'LnfQmfWlfdjfihgmggpfgqfgqfgmfhifheggbhgaifZifaifbifcifcigcigcigbigbifcifdhfdgfdgfbgfZhfYigYigZigchhdghcghZghWhhUhhTigTigVigZhgdgghfhhehgfhdfgagg' +
        'YhfYheZiecheggekffnefoegoegndglefkefkefkefkefkefmefoefpdgodgndglegjegjegkegjfgiffgffggfggfggfggfggffgffgffgffhfghfhhfihfkhfmhfphgshgwhgzhg3hg6hg' +
        '9hg/hg/hg/hg/gg/fg/eg/dg/bg/Yh/Wh/Si/Ni',
      ),
    ],
    [ // e
      register(266.0,
        'DDezuvwqhhYdq5uy2/////CEav51vrjhhlv4w56/////BGZpvvspcWekmw2y0+////CFbsyvsqeZciltuuw5////CEdx2xtpkhaftvqxx/////CEeyxxvqihbdpwry25////CEduwyvqhiei' +
        'r0su27////CEcruzvoijddmxqt259+++CFborywnibaZl2vy487777CFhtrvyteadglz2z08////CFhvpu0teYeem2tu9/////CFfupruueZYjpto34+////CFipmsyrcclgmxttz+////CF' +
        'ftlptrgXVg16su242333CFeulorndVTcp3tx3z2333CFfskptobWZlqzrv0y4555CFctjmohYVTbn0rqx01111CFdsimoiXTSbq2ts22zzzzCFcsjnmgXURXlypovx2222CFawjlleUSOWkz' +
        'upvx3333CFZtlljdVURYkrpqstz000CFZwlmlfYXRZmurptt2333BGYsmnkeXYVcltnrvv0111BGXroojcWXbiorrtsu0000CFXqpoicWWZiprlpsswxxxCFZtnnkdXZWdnswsstz000BGZr' +
        'npkdWXWdmtnotu3333BIYoprldVTVdovkrwvyyyyBGZropkdVVXeoujqvtxxxxCGZropjcUVXgnripwtz000CFXtqnhbUVZkrqgqstvwwwCFZsnojcVXXfnsjrts0111CFYtonibUWYhpphs' +
        'ttxyyyCFYuomhbVXZiqojruwzzzzCFaunnicVXVcoqinuuzzzzCFYvomgaVZbltohqvuyzzzCEXqqlfYTWYjsohuxxyyyyCFZummibVXWgqpjpstyyyyCFYvnlgaUWXhrmhqrsxxxxCFZwom' +
        'haVXWgrkgsurxyyyCEavmlhbVWYhpkfpwt2222CEbvllhbVXXeonhnsrzzzzCEbvmlhbWYZgpnfnrs3333CEaxomhaVXXfokbluu1222CEatnlgaUWZjpkcots1222CEaunlhbVYZipmentt' +
        'yzzzCEarpmhcVWYhqkbltuxyyyCEZrplgaUWZjqkbmuu3333CEbsomhcWYYfnmfnstyzzzDEcullhbWXXelkemrqz000DEaqplfZVWaknldlst0111DEaqrlfaUVakolenst0111CEbtmlhb' +
        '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' +
        '5oh5oh5ph6ph8qh+qh/rh/rh/sh/th/ti/ui/ui',
      ),
      register(532.8,
        'AOYXNYghWddAQaXRWhgcjjAUbWRamejrrAVYQOUiajqqBXXNOagUkrrBVVNPbgSlttBVWNOZfUgooBSWPNTfXdkkAQYTScpdhooBYWLOchTjrrBVUKPdhTpxxAWWOSagVlttBXWMPbgSiqqB' +
        'WVNQdfQiqqBVUPSaeOjssAWURTbcNgppAWUOTddPgppBWTNTeeOhppBWTNSeeNgppAVSPVeeSszzBWTKQfhPlttBXVKOZeRfnnBVUNTedMgppAWSOTdfXy44BUTKQdcOdllBUTQPWaMemmBU' +
        'RMRbfRowwBWULQbbQellBXVMQabRgooAXRNTdgUszzBURKQehPhppBVRKQdfQjrrBXUJOacShppBWTJOacRiqqBVRJPegPjssBVTKPZbQiqqBUSMQYcPjssBUTMQXaPhppBUTMPWZQirrBTS' +
        'NSaeRnwwBSSNRXaRkssBSSNRVZSlttBRSNRWZSjssBRSORYaSjssBRSNQXYViqqATROSccSmvvBRTNQXXTippBPTOQWXThppBRSPSaaQhppASTPRZaSiqqASRPSZbRjrrBTRNTccQiqqBTQL' +
        'QbeQgooBUQMSegPellBWPMTegOemmBWOMRcfOemmBXPMScfOemmBXOMUhhOdllBXOMVkiPennBXOMTfiPgooBXOMTcgOhqqBYONTcjQiqqBYOOTbiPgppAWQQUahSnww',
        'AE486LW13/mAD8/8OV619jAEFJEY7NB6sAGFMLg6kbQ7AG9A6Liyqa8AF681CgvqX1AE9/4IjzqY4AECLHW2ZYA5AHFOLV6Xf4RAF+C9HpI21ZAD63w+chfPsAD88z/fvqbfAE+9x+hzshSA' +
        'F81r3WgZIVAE6vm0PWOAYAF7zo3QZPCcAG96s3ScTHjAG9+s2RbSHlAG9+q1RaSFiAF78nzPQP+bAF9Ax3QSMDgAGAI9/cP1HWAG7Az7RVLCfAE44q2PVT+bAG87s1PfWDfAG95oyMaR/aAF' +
        '86nvLTR9YAG+9x5XmdGjAG++19bshGnAE78w2RSR9UAF99xzNZPATAG+/22OcSDYAHAC56VkdJhAH/B45RfXEcAH9+12LZP/RAH99z1JYO+PAG87uyGVK6FAG87w1IYM7DAG87w2JYO8CAF7' +
        '5szGQHw6AF75syFTIy7AG75rxEWHy5AG77rwEVGt3AG78syFWHs5AG68tzHXLu7AF47qzFSHfzAH4+u1HUIk5AH39tyEPEd1AG49qu+K8R0AF59pu/N/V0AF59ptBP/Y0AH59srBQAY7AI5+' +
        'vpDTEa+AJ6ByrHXJeAAK6BxtJXHf+AL6BvuJXGd4AL6CvtKZHd5AM6EvtMbJf7AN6EuuNaIe5AN5DtuLZGZ4AM5CsuJWES4AM4AstJVEL1AM2/qtJTCJ3AL19ptIP+O4',
        'INNIUMIdMMUOcUJdaHVUOIQLIXIYSLmfFUULWUJeYFmfFfdEcbFfdFdhFmlGelFMcOjgI3sJcgJfdHonHZeJcbK3uKklGgkEWeLcfHgkFcfFhhEdfGeeGmlGihEffEfgEghEbdGnnGXgJcdH' +
        'klEhkEmmFkmFmnFlnEopHrrKqrJrrJtsMyuP3wM3xJ3yI32U',
        'AUaAVZAXZAYYAZXAZXAaXAaXAaYAaYBaZHaaMabRabVZcZZdbZedZfeZfeZfdZfcZfaZfYZfVYeRYeMYdHXcCXbAYaAYZAZYAZXAbVAbXKaaYZegbhjchlehmehlehidgbbfVYdQXcSXdUXe' +
        'WYfYZfaZfcaffbgidgkeglfgmfglggkfgifgfegdcgbcgbbfdcgddhddhdehffhigfihgghhdgicgjdgihhgmjenjekjghjieikaimWgmRflNdjOdiUdicejkhirlgznd3oc4oczmeqkhjik' +
        'cglYekXckacjfdjjgkmijojiokgmjghhgdghZeiVdiUciVcidehnhfwlc3ob3oczneumgolikjjjiijiijjigijdhkZgkXfkWekXekYflZflcfkggkjhjiijgikehkcgkcfjdfjdfjefiggi' +
        'hgihhihgifgidfibeiZehadheeghggkhgmignjfnjfliejheihehgehgfggffffgfegfdgfdgfeffegfehfdggeefecfeaeeceeffejhemienkelkehjecheYgeUeeUeeXeecfehgekielje' +
        'kjdkjdjiciiciichidiidkidmjdmjdmjeljekjfkjgjjgkkhmkhnlhnlhmlhlkglkhllhnlhomiqmirnisnjrnjrnjrniqniqniqniqniqnirnirnhsnhsohtohvohwohxphzph0ph1qh3qh' +
        '4qh5rh6rh8rh9rg/sg/sg/sf/tf/te/ud/vc/wb',
      ),
      register(714.4,
        'APRTZklmAQSWhfyzAQWdkl34APTcoy//AQTcnx//ARTdp3+/APPZp0z0AQPWqvwxARPWqustARRWouqrARRWpursARPWrunoARPVqpmnASPVrqnoASOUspopAROTqmlmAROUonlmAROUqnop' +
        'ARNSolpqARNTolopASNSolrsARNSmntuASMTor67ASMSmkpqASMSmkpqARMSlhqrARMSkgqrASMSliqrARMSlgpqBSLSnhrsBSLSogqrBRLRmgqrBSLSohstBRKRqm12BRJSqn34BRJRoiyz' +
        'BSJRlhyzBSKRmixyBSJRliyzBSKRlersBSJQlepqBSKQleopBSKQlfnoBSKQkemnBRKQkdijBRKQkdlmBRLQjdlmBRLQjenoBRLQjdmnBRLQhclmBRMRiclmBQLPkemoBQLQjepqBRMQhbop' +
        'AQMRhcstBQMRefopBPLQhftvBPLRhftuBPLQgetuAQNQgctuAQOQeewxAQQTin34APSalkvwARfdmn99',
        'AT89Lul+AW+ITznxAZ4LVp+nAb0JSfzsAazGPg1mAVy/Kl+uAU07O0J0AV27R2J3AT37Q0G2AS5+Q4K1AR7/T9NDAS8/ZETEAU9BiGWGAV/DjKZHAV/DjMYHAV+CiJUEAV/DgGTDAWAEhHTD' +
        'AXAEiITGAXAFhHVJAXAEjGUKAXADiCSKAWBEiARJAWBFhAQGAWBGi/PEAWBGl9OEAWAGl9NDAXAFk7J/AW+Cj4E6AW+Ck4D9AW9Bn3B9AX+Bp2/+AY9Al07+AZ8+jx2AAZ67zwz0AZ78wz20' +
        'AZ+Ar15zAY/Dp6C1AYBFqAORAYBFsBNMAYAEq/LIAYBFp/MKAYBFqBSQAXDHqEXTAWEIsHZTAYDIuHYVAYCItEUSAZCHsCSQAYCJtCSPAYELtEXTAYEKsEXSAYBFq/OKAYAEp8MHAX/Gn8PJ' +
        'AYAHn8RNAaAHo6RPAZ/Eq4LKAY/Dp3IGAY/Fo3KGAYAIl5NKAYBNk9TPAZARiBVPAb9TdazyAb6bmkxt',
        'ISfjUZ4SO4UE4VG4TL4QIwVGkWJSZHRcHWbJYbKZcLgbKgaKbeMcgMhdKefLjfJhfKahNbhNchNfgLdgNdiNehMdiNghMmhIkiJokIrmGrnGmmKlkKglNilLilMljKkjKdkOYlOgjMhhLlfJ' +
        'lfJcfOdfNpdHoeHgdLedMrZQwcOvdErdGmbJhXKfQLhDKmAJ',
        'AWbAWbJXbWXbjXbvXb8Xb/Xb/Xb/Xb/Xa/Xa/Ya/Yb/Yb/Yb/Yb/Yb/Yb/Yb/Yb/Yb/Xb/Xb/Yc7Yc3Yc0YcwYctYcqZcnZckZceZcYabUbbSbaRcaRdaRdaRdaSeaTdbUdbVdbXdbXdcYdc' +
        'YdcYdcYecYecZecaecceceedgddiddiddidegdefdddedcedbfdagdagdbgdcgdegefgehfehfehfeffeefeegefgehgeigfigfjgfjgfigfhgffgfegfchfahfahfaifbifbhfchfchfchf' +
        'chfchfdhfehffhffhffhfehgdhgchgbigcigdigehgfhgfhgehgehgdhgdhgdhgdigehhfhhghghhgjhglhhmihmihmihlihkihkihlihmjiojjpkjqkkrkkrlkrlkrllrllrllqllplloll' +
        'mlkkkkkkjkkjkkjkkjjkjikjgkjfkjgkjhkjikjjkjjkjjkjikjikjijjkjjljjmjjmjjljjkjiijihjifjidjibjiajjYjiYjiZkibjiejigiigiihiihhihhiihijhikgilgimgimgimgi' +
        'lgijghhgheghcghaghaghbggdghgfhjfhmfipfiqeiqfipfiofhmfhkfhhfggegeegefgeegeefgefkegnegrehsehuehvehvehvehvehvehuehuehtehsehrehqehoegndgmdgkcgjcfibf' +
        'hafgZefYefXdfVdfUdgScgQchObiLbjIblFanBa',
      ),
    ],
    [ // i
      register(267.2,
        'Afw///+4y7t1p2v33xv6+8Adw8/752yqetm8/0yyz//+Adp//593yxjil5rt8ohw00Adp+/553wthkk/uv2ok102Aeq9/+5022ell1st2pk016Adq777242wkjk9ur/to05zAdt6/961y0ik' +
        'm/8r24s53yAds6/66301fgm40r25sp81Aev4/+6332ghp3yt/+um+2Afv9/95202ehi14o/wlp+1Adv7//387tljl4xm86pq85Acr///087rifq0zp12rm33Acu///65/wbgor6sx7sp3/Ab' +
        't/+/54/yYpmn0wz32r7/Acq///352qZss1zvy6vo98Ads///467qWmpw4vw6zn//Abr7//662qYout01z9wp//Abq///76zrZow5yry2s1/8AYk21/z21pmev35xy3y//7AZo99/8+2rbds/' +
        'xl8/uw//Abq/8753yrdqv4zp02vs9/Aco+/869x3fg77tn88rw/7AZo+/783zxcj44uk5/st//Abt///853rZnyq0pv/yq47Abt9//+8/yXnzr0rz/vpz8Acs///8/2vXkz1uo2tnt06Abo6' +
        '658711eez98j151v9/AYm534328ofgz/8u62qt//AXj841310ljqx92vxws4//AYl7526zukbww/2uw/rx7/AYo8593xxkYnq4yy2zpw//AZn534xv8oee4/4t48my+9AXj321utsmid1/wu' +
        'z3m0//AWj123vqoogc3/umu1q7//AXl247uppgcfx/srx5p5/4AXk043tqoebcw4us89x2/9AWj103sqlaZeu0wp0y3///AYn457trncWbjwzswx/7//AYm223rqlaZdo6un5tr168AWi06w' +
        'rofVbWsziivto9//AWk25ztpiWZXp3lgy2p3//AXj23xsoiYaWrxisq0v39/AXk26ytqkccZtznsxvw3//AXl12zuokbaWyzplxz1y//AXl540vokcXcx0rf2642//AXl53ywnlYcds0mdrw' +
        'z8//AWk41xunkZaetvpdyxs9//AUh26urlfUcY0rlix/v///AUh15uskfTZZsolfx0o9//AUh14uskhTaaqqkizxu8//AUi16vrmiYcbrrpox6x9/+AUh16tskhWcbxromz38///AUi03trl' +
        'gUdequlk2658//AUi16uqmhUefssqk/4u//+ATh05uqmfTfdzqok5zs///ATh09uqmfVdfzqomw1v///AThz/uqmgVdgzromy1u///ATh1/upmfWfixspm+9w9//ATg07upmfUclwrnl05x/' +
        '//ATg06vqmgVclxsok17u7//ATg1/vqmfVcm0qpj+4u9//ASf3/vpmfTfvvqml32w///ASe3/wpnfYlptpkovx4//6ARe3/yppeelr5qdrqw2//3',
        'AOgzlX9jComEwuSmiFGV6EAY4wagDnHlo9O0Ra8ozCx7AZ44YhGoFgr8GvQY/nx+q2AZ45ihJrEfv8EtRaGozAv4Aa56TgKtDju6DuSZEq3/x9Ab57WfIr+au3AkSY7p13t/AZ48chEl5Xsy' +
        '7NOVmiutl8AX56df/e0XppyBzNhSmnc3AV62Yf9cuVljw4nHaTglcvAX845iCeqYgizCuKmYinfxAW861kBbgTZfuGuEfWcmdtAV90DC9bTCYapFrBeIXlQpAU8qAD4eO/ZXoCtCaGYnVrAT' +
        '7e/7yfR+XXo+yGUnZlSoAV+oEK1fXAXcuC6NcJcjSqAW+rHO2eT+WWtC2NY9fl6pAV9tED0dO6VarA5aW4ijznAX+sCFvbP3VxFDGeb9pgzsAX+oCDsOLnPwGrGWO0ej1iAV9mA+uSJqKr1G' +
        'CVFbhpbgAW/qC/7cU2StyLKbtXssXrAYArDB+jV6a/kWTlsc4weFAW/u9B6iT9Y1ZNNgjg0vU0AT6w8+3fS6YojJGdcrxwGmAS4u7B2dU8ZolKHfcgyyLnAV7pBH2eUDa0IPNq+e2xHnAX/q' +
        'DHwUU9W6NHXvNlzmGnAY/pEFsOX3Q3N9lrQAfqNnAX+oCDqMZ0NzOAqjN8UjJiAX+nDEpIZ2MvL/woMyRfJiAV9kEFnGW2Ho+2smIpOWIgAW+kFHpJq6Hm/y0C9tSgKhAY/mEJqLxDPmM31J' +
        'vIbsi1AX/nGKpMwOUmB3tD0OYmi2AW+nILnKvRTm85kCqzTjcyAX/oKNqMzTXrI7kHlnUwh0AX/pKPqN1TYuH2jCHgPyn6AV8nJMnKxOUsBob3BXVmg5AW9nIOnLzPRu/mm05FXDgyAZApKS' +
        'rT5Vh5MMu3qAWFipAZBpLTsU6Wi6PIu5o9XXqpAZBqNSsU5Xi4OIs4k3UGlZAYBpNSqT4Wg0MFq5g3X4jSAX/oNRnQ0VevFAl4cxal27AX+oPRoQ0XewG/n7y6Why6AY+pQRqQ3Ze5LAs7w5' +
        'Nuo6AY+qOOnP0UcyN+o5x4JwWrAY+qNMmPyQbtM8k2SzElQqAY+oMKlMwNXpL5guPm/eHlAY+nLJlLvMUoM5fqYl+jPgAY+nJJlMwMUoM7isppAwVhAY+oMIkLwMWnM8istbCqWhAX9nLIjJ' +
        'vJUoI4erfBMXXdAX9mMIjIvISmH1dtf/NZNeAX9mKHhHtFRgFzZoc1DTHZAX9lLFgGsERcHxZnXu6UDRAX9kMEgGsEQZIwYoUs3TBPAX9kOEhGsEPYJxapUu3UBQAX9kNEgFrDOXIwZnTs2T' +
        'ATAW9kKCeDpBMVDuXmOq4N4QAW9kIBeCpAJSGvWnJr4N2OAW8nOBfCp+ITLwYoQq3QyTAX8rSBiFt+MWL0grZr3UtdAX7yXDmIy/WZCBk1dzCmzh',
        '4BP4WK4ZE4YE4XE4XF4YF0ZGpYGsYEkXElXEWXFSXEgYEaUEWXFgZEnaEYZFfbEkZEfZEOYEOWETYFebEgdEngEjfEUfEbgEmhEhgEbhEfiEfiEPjEaiGqjHihEliEjgEbgEZgFahFgiEsjG' +
        'pjHpjHoiFsjFmgFphGqhGuhEvgExhEyhE0gE4gF4gG4hI4hN',
        '/Ph/Sg/Ug/Wg/Xf/Yf/Zf/af/af/af/bg/bg/bg/af/af/af/af/af/af/ae/ae/ae/ae/be/be+be7be3be0bexbeubesbepaelaemZeqafsafrbfobelaekaemaenafnaelafjbfgbfcaf' +
        'WafTafSafRagSagVagaageafgaghagfZgcZhaYhaZhaZhZagWagVahXahbbggbfkcenceocdncdjcdebeabeYbfZcfbcedcefcdfcdhbdibekbelbelbejbefbfabfUbgQbgObfObfPagOag' +
        'OagNagPafRagTbgVbgWcgZcfedehdeieeiedgedhfdifdkgcngcpgdpgdnfejfeefeZfeWffUggUggUggXggbgffgfhgekgemgfmhflhfjhfhggfgfcggbgfbgfbhfchfdhffhgghghhgghh' +
        'fhjchlXhmSilPikNikPijThjaijhilminoioqiopiooinlhnihnhhnhhnihnlhnnimnhlmhkjgkggkdglcglbglbglbgkagkZgkYgkZgkagkagjagjbhjdhjghlkhmninqiosipsirrirqir' +
        'pipoinoimoinpippiqoiooimoikqijsiktilsilphlmhllhmmgmnhmohmohmohmphmphmphmqhmshmthlthluhluhluhluglvglvglwglwglxglxglyglyglyglzglzglzgl0gl0gl1gl2gl' +
        '4gl6gl8gl+gl/gl/gl/gk/gk/gj/gj/gj/gj/gi',
      ),
      register(535.2,
        'Ad0oek2/o/+Ag3rejz6p/9Ai4rot69z//Ai4qpoy3w/9AfviWfs5y98AfvhTfyzs83AgxjWfy2s/3AhyjWeyzt92AgvjXdwzt56Afrgajxryy/AdscVd82qx+AbsgWfxxr19AhlcZu/ttr3A' +
        'dlXUi4tuv/AcnXSt7wt2/AglVRfvqs7/AdpVQV2niz9AfmVRWtigv9AhjWUetlnx2AgjXVdskktzAghZYhtjks0AehaYgrhfqwAdfgafqgeosAfehbiqgepvAcgsZVtgXsvAdehajnfbprAe' +
        'emeiphartAdhjgZriUqwAfhwekqhbsrAfdhikugbnpAffiikrebrtAgekjkqefruAgdepiqgerxAgdahmthdszAfcZhnshfs1AfiZhkphbo1Agdbfosgct4AgdZhqsics3Afgbgopibs0Agf' +
        'bhnribv5Aijgijpiau3Aiigjloidx5Ajefenqkj01Aikdhiqkcw1Agfclhogew1AfcajjpifyzAfjdofmgdu1Agffghogfv5Ahghgfnhgt6Ahoefdlian9Aiihdgmfes5AeaYihmees0AglZ' +
        'kemgan2AfeYgimedrzAgeVklohdq3AddXfhnhen6AdcWliqjfn3AccWigphdo9AccXmfrgco7AcdZdZrebm4AbdbaYtfcn9AbcfcZpdfn/Abaeacqbiu/Aecccfqcv00',
        'AEKn8vkSgWMAEIq6v9XgYEAHLw41QbgXsANU37CZzA3uAOY17DZBK4zANVw37VEHxyANSsz3S7/ssANSsz2R89tsALQr15RCCusAEIdVJvHLsmAGJcbZvNY7lAJHchmxVjcMAEDQH5rLCfMA' +
        'EEPHAOOFfPAGFPJF8QLkTAFDHBMzJVOCAGEIES3VU6lAGFGEO7UPycAFFEAK5RMtWAFFD/I3RMqTAFGC/I4TOrVAGIC+K5UQvaAHJ/8L4URwbAHJ78S4VVwcAIK8BY7bf8lAILA9X8Yb8jAJ' +
        'M26V7ZeCrAKLx/W7diIxAJLsAW7ad9sAJKk9V3VTvdAKMhAZ7YVzhAKNiBd+cZ3mAKNj5b8aY1kAKNjyV4XUxeAKMjzU5YWyiALNk1Y8dd4rALOl1X8ec3rALPm0X8ec3uALPl1a7cc2vAKO' +
        'lzb6ba2wAJPm4c8fe71AJPm8d7dd61AKPn6e7db5zAJPl5b5cb3uAIPi8Y2WSujAJPi8Y2XRthAJRjBb6cY4qAITkBc8da6qAKVmBe/gfArALXnCeDkkE8ALUlEcBiiC5AKRkBV5WXzjALTl' +
        'JW+bf7vANVlKW+cd6kAOUkIU9cd5hAPShHT6aa2eAPQgBP2YXyZAPPfAN0WUwVAQOfDP0XUwSAQOeJT0YVySAPNdKU0WUyQAOKaJV0SPv0AMGWHU1OKsvANCTHV5LGru',
        'LSHLXELaGLYHLTFLWGLYHLYGLVHrUHQTJLSGtZHfUETQHfWEMQKcTEjaEldEofFieElhEnjGOYJnfGggETYHdeEjjEeiEnnFmoFjmEpqFZgEnlFnmFchEjkEfgEihEvnIehEnjFqlGegEmkE' +
        'iiEWcEgcErkGYeEihEikEjlEjmEhlEglEhkEllFxnJ6sI6yS',
        'AXcAYcAZcAZcAacAacAacAbcAbcAbdAadAadAadAadAZeAZeAZeAZfAZfAZfAZfAZfAafAafAafAafAafAafAafAZfAZfAYfAXfKVfbUgmVfrXftZfpZffZfQXgEWhAWhAXgFWgPVgdVgnYg' +
        'tagtbgpagkZhfYhZXhTWhQViTViZWidXieYjfZjeZjbYjUXkMWlKVmNWmUWlcYlhajkbilcijciicijcikdhldhlehmehoegofgmfgkehiegiegkfglgglgglhgnhgpigqignhggfhYdjSck' +
        'PbjQbjXbifdhnggrigrigniggggbehXdiUcjTbjUbjYbibdhdeggfgiggjhgjighhgfhgdhgehgfighigkjfnlfrmftnfrmfmlfikffjfhjgjkglkgnlgpmgplglkggjgbhgZggaggdhgiig' +
        'njgrlgtmgrlgnkgijgfigehgdggdggfggihgjhgihgghgfggfggfgffgfggfigflhfpiftjfvkfukfqjfkifehfbgfcgfhggnigrkgtkgtkgqjgmigihgfggeggfgghhgkhfmifnifmiflif' +
        'ihfggfegfafgXegVdgWcgacggegmfgqhgsigqignhghggbfgYfgYehbehefhiggligljgkjgijghigiigijgjjgjjgjjgjjgjjgijgijhijhhjhhjhhjhgjhgjhgjhgjhgjhhjhhjhijikji' +
        'ljinkiqkitlhxlh1mh6ni/oi/pi/qi/ri/sj/sj',
      ),
      register(720.4,
        'AXVVensoAYWcljxxAUddigowAVYeihp0AWYhkmnxAXXdnov2AZXast40AZYavvzvAZXauz61AZUZrvx2AYRYs3z9AYQXs7v5AaPWt2//AYOWt/2+AaPWv/33AaPW7413AcOX61yzAcNW22tv' +
        'AcMX4xs3AcMV9xszBbKV/xqzBaJW4wq1BbJV1so0BbJV2rouBbJVwqxyAbLWyqpsBcJX0qpuBdIV/pmvBgHV3ro6BgIT5qo0BgIT5rr2BhIU+qr4BgIU2qo3BfIU/rn2BdJU/pn0BdJU6om0' +
        'BeJT4ol2BhIU0pjxBfJTyojxBeJTyojuBeIVrnlyBiHVwqn3BhIUvplzBeKTvol3BdJSzml5BfKSznn/BhJTvmm9AeMSxln5AdMRzkn4BjJVunm1BhIU3no9AgLVvmr8AbMTvot6AdLUwmo/' +
        'AiLWumo7AfMVrmp/AeNVroo/AdOW1om/AhOYzoj9AiOY3pj5AhPY1qj2AgTc5riyAgWgmvp2AaYemnjy',
        'AXSixbfEAZPfzQiCAZJXkBeKAaHVjAfRAZHRh9dZAYHPe2WXAWJQc3UZAWMTa6YfAXNUd9fmAYPUi7dmAXQUi4glAXQTjSpkAYRVoXlhAYRWmdTaAXSWlgaZAYUYpjdaAXUX5lXXAXSW3mST' +
        'AXSV5oRUAXSVIqQVAWQTLnNUAWOQ5iINAWOP3gDKAVOQ3gEPAUOR1fGUATOS0hGTASOS1fFNASNR3eFIASLQ4cAEARLPFd/CARLOPeAEASMPOfCKASMQKgCKARMRMiBIAQNTokDMAQOV8mGQ' +
        'AQNUEnFOAPMSElFMAPMS/jFOAPMS5hDOAQJR2f/MASIQ2e9GAQJR2e/IAQLT6iCLAPMT/jAIAPOUClBEAPPVCmBFAPPWBoDOARPXAqGLASOW+oG+ASOXBpG+APOV9nEKAPNU4mESAOOV3nHR' +
        'AOPV6mIIAOOU3kHXANOT0jHfANPU1kImAOQW9lKwAPRZFoKzATScGrKzAWRgDsGvAUHuGpDkARC+EkGW',
        'HMdXKQxGHyHGoKFdNHUOKQRKRTKaPHfSFeUFcYHfXFZZIXaJYbIYbJacIZcJfcGjeEhgGfeGefHfeGggGkgEkkEjhFjhFkhEjhFigFdgIbgJefHhgGhgGehHfiHoiEilGaiJfiHmgEpiEehH' +
        'gfHuhExgGkjEciIihEphEklEklEmjEqiEthExeEzWGzFHpAJ',
        'ATaATZASZKSZWRZfRZmRZsQZwQZzPZzPZzPZyQZwQZtRZrRZoSZlSZiSZfTZdTZaTZYUZWUYUVYSVYRVYQWYQWYQWYQXYRXYRXYTXYVWZYWZaVZcVZdWaeWafXafXbfYbfYbeZbdZbcabcab' +
        'cabdabeabfacfbbebbcbbabbZcbYcbYcbXcbXcbXcbXdbYdcYdcZdcZdcYdcYdcZdcZddZddZddZddZddYddZdeadecdfddffdfgeghegifhjfhjfijgiigihghgghffgffgffgffgffgffg' +
        'efgefgdffefffffgfggfggfhgghgghgghigikhilhjlikljkkjjjijjijjijjhjjhjihjihjihijhijhikhjkhjjhjjhjjhjjhjjhjjhjihjigihhifgiegidghcghbghbghbghbghcghdgh' +
        'efhggihgjhgjhgjggiggiggihgihgihhighiehidhhchhdhhfhihhjkhkmikniknikmjjkjjijifjhdihbigaigbigchgdihfhhghhihhkhhmhhohhphhqhhpihnigkighhfehfbgebgecgf' +
        'ggfkggoghrghuhiwhixhiyhixhivhhshgoigkifhieeiecieciedheehegheihekhemheoheoheoienieljdkjdkjdkjdkjdkjdkjdljclicmicnicoicpicqhcqhcrhcshctgcugcvfcvfc' +
        'wecxdbycbybbzZbzXbzVazTazQayNZwKZsGZoBZ',
      ),
    ],
    [ // o
      register(267.8,
        'HBNqz/7//52x0x2+p2//svGBNu1/9//85v4/y+r6//xrGCLp7///8/1w/tz/my//moGCNv3////+5u3u37g3//xwGCNt3///+//u7q7/ow//9sGCMsz/////9t7p/4tx///0GCLqz//8//93' +
        '6z43/p8/2tFDKq0//98/400x50/h7//yDDNnx5//6/4z5306/xy///EDKru////2/q/v829s2//5GCJuu/2//4/p/o93/q//5/FCKru+37/34u4x11/j////EDLuw/5/7+44vw0+43///9DD' +
        'Ouv5+9//88u5y67+3+/2DDLxx/8//39rzp6z+q///6EDNy097//6+s1m/15u///4CEX3x6//9+96z85/5/1///DDQt08///7/s8p/644//65DEPtwz///+80/1/9377///DERtz0/8/+/70/' +
        'z/28x///CFQww0///65t7266z///+/CEPwzz//+/29z/16v8////CEPw01////4y7/75z/8//4DENuy+//+//s/0+00/////DENyx0+///4t0573t/7///CEOwx5//+87w4871t/////CFNu' +
        'x8////9028/0t/////CFOz00/+//6u2/58v/////CFNxy3/99/7z54/5t/////CEMvx8/8/45s235zs9////CFMwv2+/891w+44335////CGNyx7///74w450zz/////CFNw0++//95t4zz3' +
        'z////2CGMxu39///4v3314w/9//9CGOvx2////4y3413v/+///CGOxx1//+9504657x/////CGOzv59//+305312r/+///CFNvv+//9/25692zp////5CFNxw69///7z/612s////4CFNxv2' +
        '+/8/3x/6z2w////5CFNxw76997+1+80yt+///zCFM1sz89/72y36z41+///+CGOwuy//97720/r/34///+CFNww947/86x/727u6///2CFNxy998/75z92830////2CFN3ux97+85z2/q/13' +
        '4///CFO2t1++//3y11t3sy5//9CFM2w////93z6wv0t2////DFKzv5/8/84w3/m21y4///CGK/x5///83r0/lz557///CFLyz////+6w6zxwu1////CGLzw8////1o96vys4////CGM2w///' +
        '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' +
        'mjkljlljlmjlpjlsjlwjm2km7km/km/kl/kl/kk',
      ),
      register(542.8,
        'Am0+//z/9//Aj////1////Ao8///+/8/7Ak5///9//9/Ad9//7z/3/7Ac//77270/1AZ1//70596/AW364///53zAUv25/4t6x6Ab159/8+//yAp4//74/5/+Ak345/5/0//Am784///z//A' +
        '1066/1/z/6Ao25460/u/3Aiv049x5o60Ahux44w6q/6Ajvv37x2q54Anpx34x5u+/Agru35y2q87Aeuw02w7t/9Alruy3z0u+/Ajnv31z4w//Afns+2v4u/+Adqt00u8w//Ains0yt/z/+Ad' +
        'mv0yu/x//AZoyyzt2t/3Aaos2ww1s9/Ablu0yu+w//Ablrzxu9v/7AXmx51w2t//Adks/ut/s//Ajnx/uz8u/+Ailx/rv+u//Aekv/wxyr//Aijt5vy3u//Anlu/u29w//Ailv20zzs//Agl' +
        'x/401t//Ailv/uw4x//Ahlv+y03v//Acoz2zxzs//Acov/011t//Aemw6s35u//Agkt5qz8v//Aejy+q33w//Abj69v34u//Abjx5t76w//Adj08t/5y//Aajy3s3/z//AXk05t22w/+AXlz' +
        '/z0vv//AYlx/013t/9ASk1+43ws/5ASk7813xr/5ATkz311zu/7ASl3/+1uw/4AQl1/+yry/8AQm454zrv/7APm/34ttx//AOm/32rt1//APm/54ut0/8AVo2/poz325',
        'AkHdM1yu+t1AnFWBwv3U0xAtEH4gnWfR2AvG7wVkbTQ0AuIMzSfVLtXAuQUzTeUKUSAxW6oVgeMQwAzsDiSpvRNwA0tGlitwiwsAxoFlekzIwxAsuCeaj2EnwAs1/bQev9JwAq69fPc27O0A' +
        'q89fQe7AbAAt89eNb0Ch4At6+cMcyGmwAs49bMdzHnvAs28YNdzDenAv07UNd1DdpAv28VIZzDiyAu47UATv+f5As26TBUy8bHAsx3QDVv8ZNAux4REVs/dMAty4PCPm2X6Aty2OCOk2Z6Av' +
        'y3S/MX3a3Aw04T6LR1X6Awz3S5JT2XHAwy1P8JR1UiAxy0M9JP2WiAyy3K+KQ6bmAyx3JCPT8g7AxvvWDOn4e4AxuwSDNe3c+AyxzWBNa5abAxwzgAMc3XiAxvxd/Oe1WkA0xxaAOc4YnA1y' +
        'yaFQd7bxAxy0MHRe4cFAwy3XFQf3gTAw06aDOe5jUAw06ZAOW2gqAxz1WAMW0fnA0yyVALe4kgA0zzU+Kg4kZA001X9If4iWA1z1W8Ib2fTA102V8Pd4heA104U8PZ6kfA217Y8PX8jZA327' +
        'bAQY/teA216cCOW8qcA23/f9MT5kRA23IeALU4hQA13KdELR2hOA22MdKQLyi6A23NeJPLzn4A02Lc+GIze8Ay0Pa9BCuW+AwwoS+/+nQtAvt8MDEAkZmAvsGSFbTzdS',
        'kALmAHfLJaIGVIEOEFJBIJRIJOGJIG2gElbHiXGmcFjbGecHXZFidHjgGbcGYcFidHlhFWZEffHhfHffIedHadGhiHggHXcFdeHsnEmjFbdGggHojEfgHaeGljFjjGehHggHomEimHlpFemH' +
        'hqHosEnsFhpHcmGlrGdqHhqHjsGgqIdmHfnIlpGwqF5uM50V',
        'jAgmDgoGgoIgmLglMgjOghPggPgeQgdQgbRgaRgYRgXQgWQgVPgUPgSPgROgOOgLOgIOgFPfCQfAQfARfARfASfATfATfAUfAUfAUfASfARfHRfWUglZgwdg2gg2hgzhgtggldgfbgfaghag' +
        'jagiagibgkcgmdgmdgkdgjdgjdgkegieggegfegeegddgbcgXbgXbgacgedgieglfgmggmggjgggfgdegbdgbdgadgadgZdgZdgYcgacgedgjegnfgohgohgmhgiggefgZdgWcgVbgYcgceg' +
        'gfghfghfghfghfggfgffgffggfggfgefgdfgefggfggggdfgaegafgcfgfgghhgihgihghhgghghhgghgcggYegWdgYegbegdfgiggnigrjgskgrjgqjgoignigkhggggdfgbegbegefggfg' +
        'hgghggjggmhgoigpjgnigjhggggeggdggbfgafgcfgfggjhgligligkigkigkigjighhgehgehgghgghgghgghgjigmjgokgokgnkgnlglkgikghkgjlgmmglmgilgekgdkgekgglghmgimg' +
        'hmghmgimglngoogopgnpgnpgnpgnpglogioghnghnggngdmgclggmgkngmogloginggngfmgdmhcmgcmhemhinhinhjngjngjngjnginhhnhgmhgmhfmhelhelhdlhelhelhglhhlhilhkmh' +
        'lmhnmhqnhtniwoi1oi6pi/qi/qi/ri/ri/ri/ri',
      ),
      register(714.8,
        'AZrvsq5/Aax1sy33Aaz7lzzxAbz6m10+Aax/mz60AWuyotz3AXvyp173AWwyr277AWuxt947AXswv///AXp1u///AXoxx92+AVm4x9/5AVmyz60zAXos93y7AXmr63y4AWk28478AXk0/344' +
        'AUjw12z2AUkvy2y4AVkyz2z1AUkwx1y6AVmux119AVlsy1yzAWlr13y1AUiyx03yAVjvx10xAVjuwz11AUiz0161AUhzw061AUjtx0z0AVjry3w5AWivy3x6AWhz1/79AUhw0/2vAWjp2/v5' +
        'AWkq1/w3AXjq0/y0AVhuy+3uAVhvv83yAVhuw73yAVhvw91xAVgxv/4yAUgxu945AVgxw//0AVf2w+//ASgsz724ATg0z//2AWhpy/37AUhs0902AUkuw/1+AWjtx84/AWi2y//8AVhvx965' +
        'AWjxx7/8AWjwx873AVh0w6/8AVh4w8/5AViz0//7AUkv08+/AXkvz/57AWlt089/AWtvy//6CEXflnpZ',
        'A30Y+JjHA72c1CqcA9yfuzitA7sYigTnA4tNecOoA4wMeeNtA3vNcdLtA2tLZZHqA2wObbJrA31RhcM0A65TqTDxA76Vvc8hA67Vxe4cA67Yxi6gA79b1pDnA7+c4sFqA5+d6qGnA48WDmAl' +
        'A68UFh7lA79UGh6kA79UIj7kA79WHi7lA79YFh+sA7+ZEjDrA79ZEjDnA68WFg9kA67UGf7iA79YJmAnA68aHmAmA57YGj/kA79YKlEpA8+aLnGtA8+bKpI5A58cHqH/A68bHqH+A88cIoI9' +
        'A78dImI6A7+eJpK+A8+dLqL/A89cMoG9A89bMoF7A78cMnH4A78eMoG3A79hMpG2A68jMqH5A68jMtO4A79gPsM5A89mLtW5A76pFrUtA76iFeHpA77hGaIqA8+kLsQ9A8/jQuU/A8+gRtQA' +
        'A9/hSvSIA9/iSxTJA8/lSxSIA6+rQ0YLA5+nN4UJA6/mR7aLA8AoS9eNA9ApN8eKA+/pD7czAD/m+4ru',
        'JPWSQQtGIxOFkRJVTJNaEMbEObFSeGgXIgaImYGgcIXjIbjKrZEmcGifHfhIhgHggIeiJbjKclKleGhfIghIneFlfGeiJclKihHodFjfHXlIVoHblKhfIigHjhHigHihHlhGogFrfEhgIogG' +
        '1fEbhKQqFakKidHffIdfJfhIjfHkcHhdIchKYhJXhJYWKiAL',
        'AUeAUfAUfJUfRUfZUghTgnTgtTgwTgyTgyTgxUgvUgrVgnVgjWgfXgcXgYYgVZgSZfQafObfNbfMcfMcfMcfMdfNdgNdgNdgOdgOdgPdgQefSefVefZegcdgfbghbggbggbggbggcgicgkbg' +
        'mbgnbgmcgjcgfdgcfgZggYhgXigXjgXjgZjgbigfhgjfgoegrdgsdgrdgodgmegkegjegifgifgigghgggggfhgfhgghghhghggigghgghgggggfhgehgehgehgehgdhgcigaigZjgZjgakg' +
        'cjgfighhgjgglfglfgkfgifggggfggehgehgfhghhgjgglggnfgofgofgnfglfgjgghggghgehgcigbjgbjgcjgdigfigghgiggkggmfgofgofgnfglfgkfgifggggchgZigXjgWkgVlgVlg' +
        'VlgVlgXlgZkgbjgeigghghgghggggghgghggigghgghggiggjggkggkggjggigghggihgihgihgihgihgjhglhgmhgnggnggoggpggqggrggrggpggmggjgghggghghggjggoggsfgxfg0fh' +
        '0fgxggqhgjhgbigVjgRlgQmgQmgRmgTlgWkgajgdigggghfgiegiegheggfgffgffgfggeggdggcggchgdhgfggggghggifgjfgjfgkegkegkegjegiegheggfgffgefgdggcggaggZggYhg' +
        'YhgXhgXggXggXfgXegXcgXagYZgZWgbTgfQgiLg',
      ),
    ],
    [ // u
      register(266.4,
        'AUa597////////7///////AVuz58+6//////9//////9AVa3/+9+/3/9//3///////AWV2/7///3/2//1///////AUR7///695/1//////////ATPv5////7/+////9/////ASNy/8+9/8/5' +
        '//////////ASNz4////7////////////ATO6/8+8/9////////////AVR9/998/9/67+//8/////AWP0/////67///////////AVW6/96/6//5////5/////AVVy/79+/9/9////7/////AU' +
        'Sx59+5///4//////////AVQw82//+/////5///////AXNx4////8////9///////AVO190//+//7//4///////AVQz855//5+28/////////AVLt/+/9/5/+//////////AXLv259/+6////' +
        '+///////AULv456/57/6//8///////AUMt74/97699//+///////ATOl+/4+47/5//////////ATNn+06////07/1///////ATLu4z7/+//7//9///////AULw549//7/9//5///////AVLv' +
        '14/+9/9///3///////AULv859//+////28//////ASLq54//7//8//08//////ARMp23699+/3//99//////ARLo55/9+//2//////////ARLr00+6//7///87//////BRLr53/+/9/6//91' +
        '//////AQNn2x89//76//+8//////AQLq52/7//////+///////ASLr126///////5///////AQMr60////9////5//////AQNs409/7/7///95//////ASLq9/9//+6///3///////ASLq43' +
        '6/9/7///z4//////AQNp24/6///9//1y//////AQPt5//8///8//84//////ARNu37/9/9+///9y//////APNw5363448+///y//////APMv94////8////2//////AQLt75////9///61//' +
        '////BQLr81////////+z//////APMu5y//+/6////1//////BPLv2z56578///21//////APNy50////////4y//////APQx92+595/8//9z//////AOMw455///+////w//////BPJr0768' +
        '//////4z//////BOL161/997////9y//////BNL0/22/974///4w//////BOLy53//+/59/9z0//////BNL141//553///41//////BNL030/8//1///25//////BNLz529//71///49////' +
        '//BNKx23////2///z///////BMLyx2+//97///zz//////BMMtz49/5/5/+/xy//////BNKu13//9+59//28//////BNHv3+///55///6///////',
        'AQiX/IR/gi3p9YoPbnIgTSAQkSyCc5mkggoWYRI/qdHRAQoNuAp88kYarfZTBD4XJKAPpG66FwDpXWuqUUCG4JP7APoB76EgHPRPnKUK7LAHEgAQn/bw1RxVVH3NoZ1QKF/ZASl+fyhCs2T3' +
        '0NmQ4WW+BlASk+i5VAq3d0uK0MFYjwGqASl+i1PEO/i91Zu1GQlmKmAQo8Ks/VM5j95UxpDK5NccAQn/KyCiJ1hu2S6rJN9SiFAOoAQlEuOznmqP7sQp4UWAANq9FiHrO62FoS1kNnePYtAO' +
        'p7FhDrH9950XztJkZmcXAPo7Jd6nExEy6cytJEW2iTAQo8OltoPVrvkzzqABYCUuAOp5Po1qQ9hvk427JHKEGrAQnARp3qL9+1X363KCNnH0ATlCPuCoL70545AyHw5layASkBLwRqO2s250' +
        '+s7wuTU0APnBNoYuQwtx+wFI7H0ML1AOpELiYxY5k018GIKItPK4AOpFPm1sY0YA1I9EaQgCQ+AOnEPpcjPfS9xR9Dggfga2APkBOnXhFI20wrAQwplGX2APkBRlAiGD11kt+ElEgDNCAPjA' +
        'ToCsL835dtFMqIeFL5APj+ToGvQ53NkrLP4HeRKyAPk8SpM9Ss0BZhRS7dEdLxAPk8RqL7Qqt6CYWY+dx6LvAPk7SuL2Nxp4LVhdAi3VOqAPk5UvMyM0k0PVqiFmASQtAPk4VwIuOvetSUqi' +
        'Cj/NNsAQj4XxJrTyhxUVsg9f9NKtAQj6axKcU2mvJXqb2oDpNxAQj8dzR1V2szAfqpTtF213ARk7g1T3a/wzUkvsX1L9g7ARk8h1S7bBzjRlTqb4Qth8ASj+h0P5X/zV6iYlg5Ijm8ARj/dz' +
        'V3V4wC5bSmyzvba1ARm/bzX4X4w/Giemsy0hfvARl/ZwT4Uyu7Qohmlx9wR6AQkAbuQ4UzuD4jrk6r6aI9AQl/ayU5Wxt82YvjJv0JIEAQmAUzW9Swt0zWsfNrP+Y1AQmCNvcANwsy/cXcXs' +
        'O2E1AQnDUyiHHxlv+cmfnsM2E7AQoDYzl/WzosEdmgQYW6f9APoCYzn+V0ntxXqchj24jwAPo/UxpBRzq0mTmWim2ExqAPo+WxpDW2q3wRYUiW6LXsAPpFVxoDPzh21RXTAW1PTmAOoGZxnE' +
        'HunmpTbRqX1YOgAOqHZvnDKlglrQeYma1KtiAOqCYtl8JnarkJoZaZ2OvhANqAavxqHtZ4iHjWaj7I1eANqAWw94HrarpLpUgl9JvgAOqBXx05Moco0PpSmn/ozmAOqCYws2Mpdn4OtN5tBa' +
        '1nANrBXsnuJobonUvFfv1WwiANs+WrpyImXrwYy/KzxN/dANs9TqrWK5XmwTy8E20I9ZANo9TkpWM4WlrSu5M0Ww7OAOj8YfobXxKNjqq5Q4zxd5',
        '2fL2ZJ2WG2XE2WE2YG2bG2eG2fHsWGzaFVWFWZEZcFgcFyhEabHRaE2fGxgFgcEbcFQZEQbEjfEmgEshFifEdfEagEZgFdiEbhFTfEhhEliEbgEhhExjEnhGTfFdgEjiEafFfgEjhEghFeiE' +
        'dhEXgFPfEdgEliEdgEliFkjEhiEhjEjkEjlEjlEplH2mO2rY',
        '/ec/ec/dc/dc/dc/cc/cc/bc/bb8ab6ac4ac3ac3ac2ac2ac3ad4ad6ae9be/be/cf/cf/cf/df/df/ef/ef/eg/ff/ff/ff/ef8eewcdqbcsadybe2be2cezberbdiacaabWZbUabUabVbb' +
        'WbbYccYdcZdcZdcadcbdcdedgedlfdqfeugexgfxgftgflffadeRddMccNccRcdacdldfveg4fh8gh8gi4ghxghrfhlehiehgehfegfegeegbdgYcfVceSceQcePcePcePdeQdeTdfZegefg' +
        'jfglghmghmghmghnghpghrghsghshhpghmghigggfhffgefgdggcggbggbggaggZggZggZggZggZggahgbhgdhgehhehhdhhbghYghVggUggTgfUgfWggbgghhgkihmihnihlhgihhfhgdhh' +
        'bggbggcgfegfhgflhgqhguigxihyigxihthgnhggggaggWffUffUgeWgeZgedgeggfihfkhfjhfghgehfbgfagfbgfcgfeggfggggggghhhgjhhlhhmhhkhhghhcghaggbhgehghhhhhhghh' +
        'dhhaghZggYggXgfUffRfePfePfeTgeXgeagfdgghhhkhimhilhjjhjggjegidghdgheghhhhlhioijpijnijkiijiiiiihiihihgihgihgihhiihiiijiijijjijjijjijjijjijjijkijki' +
        'jkikkilkinkiqkiukjzkk5lk/ll/mm/nm/nm/om',
      ),
      register(536.8,
        'ARv//7/4///APx5/+/////AS32/583///ASz2/4/1///AQ/4/1+5///ARy571+4///AVr17v8y///AZqv2t/////AVty8p/6///APt76z/+3//ASxy73/+3//AQv7+9//5//AK3z3y/+///A' +
        'K1v1///+//BI3v49/++//AM/18//////AP/04+/////AM1w///////ALx0///////AM00///////ALzx99/////BIyy30/3///AOw0/1/////AO12///////AP73///////AOz3/8/////AN' +
        'w4/8/9///AMu8/5/////AOv29//////ANw3/5/////ANy189/////ANtz33/3///AMvy62/3///ALvw52/6///AMwy/z/0///AOtu8z91///ANty209z///AOu0/2/0///ANz090/1///ALx' +
        '1/x/0///BI4y80/0+//BK2v0z/18//AK3uzy818//ALzw3z82///ANyx4042+//AO0x/722///AOwv07333//AQsx4336+//ATtt5x425//AQrv9x524//AQnw04346//ASxtz4079//AUv2' +
        '72x37//ASoyxy8w7//ASny11408//Ahnx01z7///Ajpzx024///Acpzyx64///AXm1yx54///Aao3yv79///Agp0wx67///Ago1zx56///Acp15z67///AUq3604////',
        'AKXRl6YauU4AIXPrJjQAfAAIZPwKgNHiIAHVPvKhJFkEAEESzNlGFxGAC6W3RoIU/PAA0W2ZoBaETA9kJk0xI/PPA8eJcttO6RVA8dSXkdR4WmA7caadWY5amA8beebIV2JmAAg3dd7K26dA' +
        'Co8aeNN8AgAAr5VSUDl3PA5o3TG/9XwSA2d2UGD6QwWA4Z2WMFEl1UA7Z4TLGLv9ZA8Y4OAIOyFaA7ZzICDFj5SA8lxJWzDi2TA8gyPt3Ho8mA4Yzds6In9fA0OvMmADj0UA1SxFmGFk8XA3' +
        'WyCmEInAZA3WzCn6IrAYA2U0GoBJu7VA1U0PmCJw7SA1TyNjAFb6SA2UwHh9Ea3UA3UvGhAEc1RA3UvEfEFgyPA6WxDhGNn5PA7ZzMoOUq/VA7Z0TqQWtCXA7a4WtVawGRA7a3TvVYtDoA7Z' +
        '1brUVvAqA9c2WpUVxCsAAs5UqSVzFxAAt7XsTW0HzA+j8ZvXb3O5A9f+YtXf8Q+A8h/etVe9T/A6m9gxUc8Z+A5m8izUa8UBA3i7ivTVyM5A3g8lrSSxJvA4f/qtTW5gxA3fCkuTV7b8A1k9' +
        'db6GZk/A3m+ggCQ3cvA7oFooRR5ayA4mDrtPM2VpA+k/psMGuSjAEj/kpIEnNlAGjBkmFDlIpAJj/jkBGpHjAMk/jmAJrHoANl+jnCJsJzAGk4gnDHpErABk2coFIn/m',
        'HfFHlEHrEHpEHmFHiJHTHHSIQfFZfEgfEkgGdkEUmEdqEzpF2tEnlIdiEeiEhhFXgESfEkiHriHigFdfEcfEeeEggEjfFddEfgEigFcdEZdEbeEdeEeeEggEbgEUhEWiEbgEZgEfgEffEkiG' +
        'ofHjhFijFumGwoFgkFmqHvrFztE3xE31E31E1yE30E32H3+P',
        'AhdAidAidAjdAkdAkdAldAldAldAmdAmdAmdAldAldAldAkdAjdAjdAieAheAgeAfeAdeAceAbeAbeAaeCaeGaeJbeMbeOceQdeTefWffXffYffZffbffdffgffiffkffkgfkgfjhghhggih' +
        'djiajiYjiVkiUkiUliWliZmjdmjimjomjtmizmh2nh4og3og2ogzngvmgrlhnkhijhfihdhhdhhchhchhdhhdhhfhhghhhhhhghgghdgiagiXfiTfiRfhQfgSggVggZhgehgjhgoigrigrhg' +
        'qhgohglggjggifggfgffgefgcfgcfgbfgbfgcfgdfgefgefgefgdfgefgffggfghfgifgjfgjfghfggfgefgdfgcfgdfgdfgfggggghghighighhfhffhefhcehbegaegZegZegYegZegZeg' +
        'aegbegcegdegdegdegdegdegdfgefgffhffhffhfgiegidgibgjYgjWgiVgiUgiUhiUhiVhiWhhXhhZhhaghbghaghZfhYfgZggaggbggdggfggggggfggfgffgefgfgfhgfkgfmgfngfogf' +
        'ogfngfmgfkgfjgfihfhhfhhfihfjhfmifqifujfxkfylfylfwlftlfplfkkfgkfekfflfilfmmfpmfsmfunfvnfwnfxofyofzpf0pf1qf2rf3rf4sf4sf5tf4tf4tf4tf3tf2tf2tf1tf1tf' +
        '1tf1tf1tf2tf4uf6uf9vf/vf/wf/xg/yg/yg/zg',
      ),
      register(718.8,
        'AZuxt3//AXxz0w//AY6v36//Aa/u+8//Aa/y////AZ6w////AY/0////AZ3v7///AW0v98//AW1t87//AWws759/AWus////AWtp////AWto////AYrk8///AXtl+///AWsj8///AXpl////' +
        'AWrj////AXph////AXqi////AYph//+/AYnd////AYnd////AYnc//+/AXnd////AYmb//8/AZnc////AZnb//8/AYnb//7/Aanb//8/Aand//7/AZmc//7/AZlc//4/Aamc//7/AZnc//7/' +
        'AYlc/94/AYmb/95/AZnd/53/AYlf/66/AZkc/72/Aale/63/AZle/10/AZle/21/AZle/43/AZlf/32/Aakd/62/Aald/+7/AYkd/24/AYki955/AXkf/56/AWkd/46/AZiZ//9/Ablc//7/' +
        'Aajd/87/AYje/44/AYje/11/AXje/22/AYjf/30/AXkg/20/AYli/82/Aavn//9/AZ99////Ad/2/53/',
        'A3nCEcjJA7sGGZnQA7wFLVAdA6r5GIvLA6j3DIuWA6g5CL3hA5iAAUxjA3hEDUujA2mHDSsiA3tKFZzhA4wNHd7aA6zTMiEgA71WTqUrA72XYwY9A52VVtVEA62WX5ZEA63XZHiFA73XbUoF' +
        'A63XZUoKA63WYRsPA74YeVzTA65YeW2SA53TbRzPA42QWMwKA42SSPyIA54VTS3fA54VVQ3dA54UWO5nA54TUM5iA52QTK3eA40ObL3cA51QkO7hA41RbO8iA41QKN5fA41QbM1fA42SfN2j' +
        'A52SlO4lA53TkT6kA75XqZCpA85YzYDtA62R7P3cA51S1Q6dA64W0UAkA75Y0VDqA65XAVAmA54W9UAjA53S/R9hA42SES9mA64W8VCpA87d7dHhA97d8eIEA76ZJcEFA54QIV4hA42PFP2g' +
        'A42QBN0hA42T3O1fA43U3O1aA53U2NyTA43U1NyXA53V2PzXA53VlRzVA52VXUzUA60VcQvWA3mbsQsV',
        'IMXIWSjQO3UK3QK3SK3TGsVEkUFeRHYUJTbJUdJabJdYHdZHbZIYeJdcHcbIaeIddHicFkdEffHegHffGffGheFlfEniEjgFkgEmgEmhEjhFihFggGbgIdkHnfEkhFegHghGifFihFnhEmjE' +
        'djIVpKXpJemHtkEvrEppElmEkmElkEmlEokEwiF3hH3LJ3AM',
        'AVeAVeAWeAWfAWfGWfQXfaXgjXgsXgzXg6Wg/Wg/Wh/Wh/Wh/Xh/Xh/Xh/Xh/Xh/Xg+Xg7Xg4Yg1YgyYgvYgsYgqYgoYgmYgkYgiXggXgfWgeWgdWgcXgaYgYZgWagVbgUcgTdgTdgTegUeg' +
        'UegVegXegYdgadgbcgccgdbgdbgdbgdbgdbgdbgdbgdbgcbgbcgacgZdgYdgYegYegaegbegddgddgddgddgcdgbdgaegaegaegbfgbfgcfgdegeegfeghegiegjegkeglegkegjfgifghfg' +
        'ffgeggdggdggeggeggfggfggffgffgffgffgffggfggfghfghfgifgjfgkfglggmggnggnggnhgmhglhgkhgkggjggjggkggkggkggkgglggmggmhgmhgmhgmhglhglhgkhgjhgjhgihgihg' +
        'ihghgghggggggggfggeggdggbhgbhgbhgchgdhgghgihglhgnhgnhgnhglhgkhgihghhgfhgfhgehgehgfhgghgggghggiggigghgghgghggihgjhgkhglhgnhgnhgnhgnigmigligjiggig' +
        'djgajgXkgWlgVlgVmgWmgXmgXmgZmgalgckgekgijgmjgqkgtkgvlgwmgwmgvngtngsngqmgpmgomgmlgllgllgkkgkkgkkgkkglkglkglkgljgljgljgmjgmjgmjgnjgnjgojgqigsiguig' +
        'wigzhg1gg3fg5eg7dg9bg/Zg/Xg/Ug/Qh/Lh+Fh',
      ),
    ],
  ]},
  // f4
  {lead:true, vowels:[
    [ // a
      register(261.6,
        'AXickx814yirlhyn3439/wDGLHWqnswselsqy2//////DHMHSnjorxqfkenq0/////DIKIP2qprtnbfimr89/0//CHNHTonrqvwehgiu29/4//DJNGSiosoxtXibfsq690//DJLGThptpuxY' +
        'gbgor+2///DJKGRg3tqqpagcirv+////DJKGPewvqpobhcluv+61//DJKGQdsqnmkacagqu25y//DJKGQcqqnnmZeejsv55x//DILGQcoqpljadektw/2y//DILGQbnomlhZbdgu0180//DI' +
        'LHOapnmlhbbafoyw/08/DJKGObnqmkiacadnuz914/DILHObloljfaaaeowtyt9/DILGPalomjhabagquv1u7/DILGPblpljiabcfqyw6y8/DILGPalomjeaZafqttwu//EJKFPcnpmjhccb' +
        'grvv4w9/DJKGObmpmigadZgqu22u6/EJKFNckpnifcgcgu012u16DJKGOblnlibeeeiv/v1s5/DJLGPammljadddhx+51p7/EJKFOcmoljhcdafs1z2x1/EJKFQdmpmljbdbfqyy/x4/DJLF' +
        'QbnnnldaZchw4v4s5/EJLFQbnomkeZaaerzt1v9/EJKFQcpplkgabbfpyw2w9/EJKFQcppmmgbbbep0s1v7/EJKFQcopmkkaabeq1u3z//EJLEQcppmkgaacdo0q0v8/EJKFPdoqmkkdcbhq' +
        'zy2z+/EKKEPeoqnlmcfcgryv1z+/EKKEPeppnklaecerx034//EKKEQdopmkhecchs704y+/EKKEOenqnjkbfdery873//EJKEPerpmlifeegqzx94//EJKFQepnlleeddfr97/z+/EKKEQg' +
        'opnlgggfhs/2/1+/EKKEQfpqnmhgfdgt/28w//EKKFRfponnfhggiy//+w//EKLFRepomlegfhiy+x6x//EKKFReromlhgikjv70/2//DKKFRfqolkhghgiy/t3y//EKKFRenpmliiighw/z' +
        '80//EKKFRdopmlighgfv+461//DKLFQeoommgihhhz//6y//DKLFSeonmlehgih1/36w//DKLFRepomlfihhgy/17z//DKLFSepommfhghg06x4u//DKLFRfpommihhji89t4z//DKLFRfmp' +
        'nlgjhgh07t1y//DKKFSfnpnoiiijgz7u0z//DKKFRgoqnmiiiih0+u0z9/EKKFRfoqookjijhz8t0z9/EKKFRfpqooniiigx/qyu9/EKKFRfnqnnmlihhz9v54//EKKFQfnqnmkhhggy4t5+' +
        '//EKKFRfqqoojiigh05u0w4/DKKFSetqpohjghh25quv//DLKGTiooqpejjkj61xvr//BMMTuoow7wsrvvs7///6//ASUedpu7+7545+z///y1//',
        'AZpx64b+ig9IRwzAaPhbwQAaqy6ze/jh8Jju6QXJNd5VAbq18tiAk2DMqx/VXEWjLgAaoz9ijCj7GOqxCPVAdjzyAYm0+ciDj7QQr1FQcCkdr7AYm0/afGj5VVt4GNf5cmhOAYm0/cgIl7ab' +
        'x6KPgJcmKzAZn0+cpKmCdf29PUlOh/LBAZn0+c2NoEeg4ASbrTkBHWAZn19b0QqFfh6BUfvfpEHZAZn1+c1QrFfi7CVk2FpDJgAYm1+b1QrFei7ATj3vuCIdAYm19bzPqDdg7/QexmtALaAY' +
        'm08ZwNoBZd59Mcumb8BXAYmz6YsLm+WZ28IZsjg26VAYm06YvMm/Za2+Jauhr5+aAYm06ZxOoAbd4AMeyks6BcAYm06ZwOoAbd4/Ndyjr6BWAXm05XwNn/ab39Lcvgs4/WAXmz4VsLk8UVz3' +
        'DWrfkt4QAWly2ToHh2NOux8QneVnyIAWkx0RlFeyIJpu2KiRQmuCAWkx0RnGezKMqv3LhNPowDAWky1SoJh0OQuz6PoKSs6OAWkx0RmHg0POty5NkQSs3JAWkxzRmGg0RPty4MkRWqzHAXly' +
        '1TqJi6YVy5/SrThv7TAXmy1TqJi6ZVx7BTrShy8TAXmy0SoJh3XTv5ASnQdx6PAXmxzSpJh3XTu6BSmOcw5NAXmxzSpJh2WTu6BTnLZw6HAXmyzRpIg2XTt5CToKYv5JAWmxyQnFf0TPr3AS' +
        'kFWs3HAWlwwOlCdxOKn06Ng8On0AAWlvwNjBcwNKly2Ic8Lkx8AWlvwNjBcwOKmy1HbBNmx/AWkuvMgAauKFjwyDVIGcq+AWkuuNhCauNHjwzEVFHcr8AWkwwPlFdyQMn03JZGGm1GAWkwxR' +
        'mFfzQMp13KiGGm3JAWkwxRmFfzPMo01JpEFhxKAWkxySmGg2ROoz2KICKkzUAWkxzUmIi3SRq25N+DRm0aAWkxzTlIi2SRq25NsJUo1NAWkwyTjGh0QOoz3KfFRnzHAWkwxSiFgyPNny2IXB' +
        'JhxCAWkwyTjGhzQOp03IfCJj3NAWkyzUmHi3SRs25MeFPq8TAWlz0WoJk5TTu57OZCQsAUAWkz0VnKk5TTt58OU/OrBXAWlz0VnKk6VUu57PE/Qr6tAWkz0VnKl5VUt26Q88Or5BAWky0WnI' +
        'k4SSs27Pz7NnATAWky0WnIk3RRr28Ov+Nh+SAWly0WnIj2RQq27N0CMi7MAWly0WmHj2QPq25L4CKl4GAWly0WmHj2RPr35J3CKn5GAWly0XmHj2RPq36J3FOn5FAWmy1XmIk3SQr46J4HRo' +
        '2JAXmz2ZnJk4TRt58L4OXs5LAXn05bpKl8VUw9AS6ahwBXAXn27bnKl7VWv+CZBfnwDeAWl27WnOj0Xbr8CyDjqyynAWnzrPeZ9kczkfv8tWxDvu',
        '4Ab4AX4IW3JOwJNqMPkOKiQIgTGkWFlWFmVHrVLlVIfaGkaHjaHicHhdJdeKcfKZhMigGmeIcfLehKofJkhGgjGhjFgkGgjGckJZkLXlKblKVmHbmLgkGcjJdjIihElhGihFfhHeiIgiGihE' +
        'kfGifFigFhfEfgHffGdfIagKbhJbgKcgJefJidJjVLgEPUAS',
        '/Ac/Bc/Ec/Hd/Jd/Ld/Md/Od/Pd/Qd8Qd5Qd3Rd1RdzRdyRdwSevSetSesTeqTfpTfnUfmUfkUfkVfjVfiVfiWfhWfhXfhXfhXfhYfiZfjZfkZflZflZflZflZfmZfmZfmZfmZfnZfoZfpZf' +
        'rZfrZfqZfnZflZfiafgbffbgfcggcghcgicgkcgkcglcgkcgjcgidgidgidgidgjdgjegieghegfegeegdegdfgefgefgdfgcfgaggZggZggZggbggdggfggiggkggmggmfgmfgkfgifgfgg' +
        'cghaghahhbhhehhihglghnghoghoghnghmhhkhhjhhhihgihgihhihhihiihhihhihgihgiigiihjihjihjigjifjiejidjhcjibjhbjhajhZjhYjhYjhXjiXkhZkiakhbkhbkhakiYkiWki' +
        'VkiWkhXkiZkhbkhdkhfkhgjhgjhfjheihdihcihcihcihcigdigeigfighigihgjhgkhglhglhglhgkhgjhgihghhgghgghgfhgfhgehgeigeigeigeigfiggighighhgihgihgjhgjggkgg' +
        'kgfkggjgfjgfigfigfigfigfigfigfigfigfhgfhgfggffgffgffgffgffgffgffgffgfegfdgfcgfbgfaggbggbggbggbggbggbggbggbggbggcggcggcggcggcggdfgefgefgffggegheg' +
        'idficfjbfjaejZejXdjVdiTbgQaeOYcKWYHTVEQ',
      ),
      register(523.8,
        'BIctiWVqr/0BHevlcZz0/3BGgyond5x74CFgzpiey1/3CFhwpkb02+vBGmwqid9344BGl0rqf1r/9BGj0rij9t7/BGk0qio/v//CFj4rip/u1/CFl4qZp9s2/CFm0oXg7t0/BGmxpdp/x0/C' +
        'Fj8sas/ot/CEhztcr8rz/CEk1udo4tz8CFjzvak4ot/CEgz3ei+wq/CEdvv5f5zt/DEfwvne4rw+DDfvwth4xx9DDgwphe3t0/DDfvqoi40y/DDfvpsk3xz/DDewnnl/x3/DDdunjk/t6/DD' +
        'ewpok7/v+DDgvqxl7rz/DDfxpmp/x1/DDfwpuq/60/DDevnlr/v6/DDfvmip/y5/DDetngo9wx/DDftniv/zw/DDevngq7uw/ECfumbm8sy/ECfunem/zs/ECeunfr/2s/ECfsnfr/2t/ECg' +
        'tneq9yu/EChtogx/+w/ECjtnfq+1w/ECjtneo+1v/EChrmbm+wq/FCfsmZl5tq/ECfsmYh2pv9EChsmcn3rw/EChspgu/zv/ECiqniw/zy/ECirldn900/EChrldm5s0/ECjrngp/71/ECjr' +
        'nfq/x3/ECirmes/1u/ECjsnhp/wz/FChrlZk8wy/FCgskXl6t1/ECfpjZl9pt/DDeoiam6pp/DDcnhYk7ln/DDcmgZl6mn/CEhppmn9pv8CFi5jWp8k2/BIo3pes1w1/',
        'APsCfsitTTSASm7anarZiQASi1ZqYoYlGARftZwakQg9AQftYjYgIg4APgwaZXiLe1AOi4egXoMg2APk+l0arYlFAOl/n3audq8AOk4k0YzdtuANk5jwi5fojALnBkvixgojAMqEpzlykxyA' +
        'Ol+t2AVk38AOi3u2GYk3AANixt3EUj59ANiwu4DVi6/AOhxo6FZl7CAOgxe7FXj7BANgvd6FWe8+AMgvaDDXb++AMfwYRDWX+9AMfzXOFYc/8ANezYUEaRB/ANe1YRDaQ/CANezWMAYT+AAM' +
        'dxUC+Yb47AMdxUD9Ug54ANcyWHAZl7/ANdzXPEgtFDAMdzWXHhuLBAMd0VXMjsPjANe0WXOlvQeANe0WWMlxQaAMdyTTMhsPWAMcwRSOeqPWANczTVRgvQZANc2VXVh5QeANb1VXZh1PcAMb' +
        'zSVUezQWALbyRUQewPVALa0SVShxRZAMa2UXXm0ShAMb2VYar5TlANb1UYaq5WkAMbxRVWm3WhALbyRUVl0SeALb2UWTg2NWAMc2TUSgzNPALczQSQewSOALcxOQOcuTTALcyOQMbwOLALc0' +
        'RWThyQSAMc1TYal6TVALdyQVYh1UZALctNSRczQYALcrMQOcwMUAMctMPPhyOXAOevOSTo3ReAQfwRWXp6VjARgwRWWp6VtAQjwRWKiwM/AOpxsx60f7AALrJty9oc8F',
        'bAMWAIPAFIAGIAGNAGXAHdDIgEKcKIVLEXLFhLKsOFrQHfSKiSLmWIkXKdZJccIcdIeeKhgLneIgcLddJceIidLkeKgeLhhMjgLlgKdgKZiHhjMnjJmjJfjLclJgnMmnKonIjnMboIdoKjnL' +
        'lmKenKXoGZpHgqMjpLdpJSpEToEYlIehLieMiaMfRLZCISAI',
        'bAcaBcZDcYFcWGcUHcSHcRIcPIcNIcLIcKIcJIcHIcHIcGIcGIbHIbJIbLIbNJbQJbSKbVKbXLbZLbaMbcMbdNbeNbfNbgObgOchPcgQceRccRdaSdYSdWSdVTdUTdUTdVTdXTdZTdcTcfTc' +
        'iTclTcoUdqUdsVduVeuVetWerWenWejXehXefXegXehYehYeiYejYekYelZemZenaenaemafkbfjbfhbffcfdcfcdfcdfcefcefdegcegcegcfgcfgdfgefgeggfggfggggghggjgglggmgg' +
        'nfgmfgkfgifggffeefdefdegdfgcfgcfgcfgcffdfgffghfgifgjfgkfgkfgkfgjfgifghgggggfggfggghghhgihgihgjhgjhgjhgkhglhglhhkhhjhgghgdhgbhgZihZigZihbjhdjhfjh' +
        'hjhijhkjhmjhnjhojhojinjimjhkjhjjhhjhgjhejhekhdkhckhdkhdlheligliilijlillimlimlinmiomiomiomiomimmijligmidmibmibmibmibnicmidmifmhgmhilhklhllhllhllh' +
        'llhklhilhglhelhcmhamhYmhXmhXnhYnhYnhZnhbnhcnhenhgnhinhknhknhjnhimhgmhfmhdmhamhYnhVniTmiSmiSmiTmiTmiUliVliWliYkhakhbjhdjheihghhhhhhghifhifhiegidg' +
        'icgibghaggYffXfeVfcTfbReZOeYMeWJdUFdSBd',
      ),
      register(702.4,
        'AOkad816ALohi22/BJphj159BHnhdu56CEleYr//DDlfXq98DDkeXr9+ECkeXq75EDjeXr7+CElcUz+/CEodUy//DDmeXt//GBlgYp//ECmfWt//CEneU13/DDneTxy5FCkfWp43FCkjYt63' +
        'EDljWw14DDonXv04DDpjVv04ECmmXr75DDljUwy7CEojUxv9CEnjTwy/CEloWs78ECirZr49DDiiWr18DEkhVt88CEkgUs67DDkkWq69EDjkVp2+DEjiUt+/CEijVu/8CEkmWu86DDjpXs79' +
        'DDjnWt82CFkmVv/3CFklWv83CEkoXv90DDksZu/zDDjoYu/1CEklXy94BGkjax02BGjhYuy1CFkiWv32CFmjXv74CFkiXvzzCEklWv11CElkWv31CEkkXt1yCFkjWv12CFmiWuzzCEkkWu3z' +
        'DDjmYr6yDDklZt80CEjjXt42CFkhXtz4BGlhYtx3BGkhYsy1BGlhYsx5BGliWs06BIjkTp96AOine02/',
        'Anu9/pV+Aoq6BSp2Aqn29IpwArk028opAsk115nnAvn647rsAwp857BwAwq844+xAvp60z6vAuo4vv6vAvo4vsFwAwo3vpKrAwq4uoJvAwq6tnO3Awr9usNBAws7toI9Awp3pgAyAvo0lf9x' +
        'Avmzlf/yAvm2mgAyAwp3ng/wAxszkd4sAztylh3vA1uvln3xA2wtlk4wA2wsic0pA1v0gZjkAyrygagmAxpxhbloAxpwgbnmAxqtfbjjAzsvgdnoAxqzjhpvAwp1iiruAxp1ihssAxq0hgpr' +
        'Axq1hiouAxp3im+zAyr5jqD2Ayr5jm9yAxq4ggzuAwp5dgzsAwp7elIwAxr+hyMCAxs+iyLCAwp9hsG5Awo9foD1Awo8fpD0Awo5elAxAwo5dk+wAwo8el/xAvn8elAyAwo8elByAwo7dh/t' +
        'Awo6df5qAwo6df7rAul6dh9rAul9enCvAun/frG2AvoAgrH4AvnAgqH4Avl8elFwAufyZXFlAsOuZTil',
        'tALoAJiAHaAEVAETAETCEWGEaLFlUKmXKcYFWZEfcIphNliLchFagEfgHhgHggHedGjgJnfLmeKfcGYaEaaEebFdbFYWEUSEbWEfcGddFXZEbdEjfIliKiiHeiFdgFkgJsiNsgMmhKkfIliJ' +
        'jiIjgIjiIjgIjhIggGchEdhFgfHkfJngKpgLofLmbKkMJeAH',
        'tAYsBYrDYpFYoHYnIYlJZjJZiJZgKaeKacKbaKbZKcXJdWJdVJeUJfTJfTKgTKgSKhSLhTMhTMhUNhUOiVPiWPiXQiYRiZSiaShdUhgWhjXglYgnZfnafnaflagkaghbgfbhcbhZbiXbjWcj' +
        'WcjXcjZdjbdjfejifilghnghphhphhohhnhhliiiiigiiehjchjahjZhjZhjahjbhjchjehifhighighighhghhhhhhhhghhggifgiegidgiefiffiggiighjghlghmghmggnggnggnggmfg' +
        'mfgkfgjfghegfegcehadhZdhYdiXdiYdiZdiadhcdhddhedhedgedgedgedgdcgdcgbcgabgYahXZhVYhUYhUYhVYhWYhZZhbagdbgecgfdgfdggegfegeegdegbdgZdgYdhXdhYdhYdhaeh' +
        'behdfgffghgfjgfkhflhfmifliflifkifjifiifhifgiffigeigdhgdhgdhgdhgehgfhghhfkhfmheoherhdshdthdthdthdshdqhdphenhemhelhekgekgekgekhekhflhelhelielifkif' +
        'jifjhfihfihfjhfjhfjhfjhfjhfjhfjhfjhfjhfkhekhekhfjhfjhfihfhhfghfeggdggchgchgchhchgchgdhgdhgeggfgfggfhgfigfjgekgelgemgengdngdogdogdpgdpgdpgdpgdpfd' +
        'ofdoednednddmcdmaclZckXcjVciSchPcfMbeHb',
      ),
    ],
    [ // e
      register(260.8,
        'AWojtifhyobgrfUgy/trrrBIQabcaYltlmsonv18/666BKWbdcZXlkfhrifo0/3333BJVacZXXlkeiqigry7/+++BJVacYUSjjfjqhfqz//999BJVaaXUTmkfgphgry8y000BIVaaWVVkjdi' +
        'uigpy/+777BHTZYUVchieinjir087999BHSYXTUbgffhhgis712444CGSYXTUahZdijdhw/w8///CGSXWSSYgYbghciy/x8888CGSWWSSXfYacebiv7x5777CGTWWSSXfbefgdiv979999CG' +
        'TXVSSWfZcefbiv738888CFSWVRSYfWZfedkx+x6444CFUZWOPbdWahcfq5968555DFSXVPPZeXbgdfnx9z6444CFRWVRRXgYbeebl36z4222CFSWVQRXhbbcdbjy8w3444CFSWVPQYeacdbd' +
        'my5x2333CFSVUPQWgaceecky9/8777DFSWVNOXeYbeZdny/18666DFSXVNOYfZceafqz8y7777DFUYVMMZeZbdYfp0/z/888DFUYVMNZdYbdahs2823000DFVYVLMZcXZeYdq5///444DFVX' +
        'ULMYcXZeXcp4723zzzDFUXUMMYdaceaeo33z/999DFTWUNNYdadfbeo03u4444DFTWUNOYdacgaen08y4333DFVXVMMZcYafYft7748222DFVWVLMYcYciafq4503000CFUWUNNZcaeichq4' +
        '8x4777CFTWVNOZdbfibfn08x2zzzCFUWVNOYebfidjs2+w5333CFUXVOOYebehchq19u4333CFVXWOPZcZcgbgq2/t0333CFWYWNOZbZcgchu7/30000DFVXVNOYbYbgchp27y7444DFVXVN' +
        'NYcZaebiqz/u1333CFTVWQQWfZaeegn0/t0000CFUWVQQWfZbeghny/syzzzCFUWVRRWfacedgmw8wxyyyCFUWVPPZbYdidjs0/y2555DFXXVMMaaWahZhv3+00zzzDFWWVLMaaVZfYgt28x' +
        '2000DFUWVNNZdXbichpy/u0222DFTVVOOYfWZfdioy/xzwwwCFUWWOOaeYcifks3/w3zzzCFUWVNOaeYcidjs0/uywwwCFUWWNOaeYbhfkq1/xzxxxCFUVWNOaeZehelqy/w2333CFTVVOOa' +
        'faegcjq0/tzxxxCFTWVOObfaeibis0/y2yyyCFVWWNOeecfgYhr0516555CFUWVNOehceeXgrz9xyyyyCFTWWOPdhcefZhr07vyuuuCFTVVPQdjdceYgpz9z2yyyCGTVVPQbjeddYgp0/wxx' +
        'xxCGTVVPQcidffahpz/3yvvvCGTVWPPdhefgais1+14000CGTWYSTdlgecZjv4//3000BKWhqccksllqmw7//z7000ARbonoqt7xszqq26/60zzz',
        'ASVh4KHQrPLR/23chafQx6ASVj4NHSvLIZHvzxhcpXhHARUl4QGYyKPhVmy8Icr5SpAQTl5RFawGJTXmv1CZt4MkAQRk5PEXtDGKWkqt8Uj0IdAQQk5OCWrBEFWkmo4Nh0FUARTm7PCbvFFJ' +
        'nnou7Ah3MiASWo+QGi2LHYzyz5C5C5RpATYrBSPm9QNi365AMCDbF+ATXtDVSrERXn9B/KvMUd3IATWuDWStFQXn+BARvOYq3GASWsBURnAOUj587JoJUtp1ASVq/RPj7LOfz12Cc+KbgsAT' +
        'VqARQj8LLf000Ba8GdipATVtFYWvGRSm+5/RlGTp03AUXyLfh7Udx6USb0eoKboqAVYyMgg8Uft7TOayUk/WhgAUYwIca2OaixJEMk+Wl7NTAUYuFZXxJWftE+HX1Oe2/HAUYvGaZ0MXhwIB' +
        'Oi1Sj6VRAUXwHbb2PZmzMFRo4Zm8VaAUYxJde5Tcr4RKWv6qyKemAUYyLfg9Vhx9WQfz1u6PfqAUY0NhjBYm1DbZn4yxGYiwAUY1OhlCZo4Fccq8MtKgn1AUY2PgnCbq7GdesCiyQjq4AUY2' +
        'OfmCaq5EccqBgxTopwATY0NfjAYn1AZXk5boLjgpATYzMfh/Xly+XUh2ZpBYeqATY0NfiBYn0/YWi4cqBXftATY2PflCbp4Cabk/rxFcn2ATY2PejBZn2AXXh+nq+Vj1ATX0OfiAYlz+VUe5' +
        'io8Sk1ATXzNfgAXix9USd2eo9SeyATXzMfgAXhx9URc0eq+TdwASX0MghAXiz9USdzmu/OawASY1NhjBZk2CYWg3nyIWd0ATY2PilCbn6Fcbk8mzLbl8ATZ2PikCbn4Ecbl6x1HUn+ATZ1Ni' +
        'iAZl1/ZYj461CMX1ATZzJfd6Ueq1RLVpIhvENeASYxGbZ0OXjuHAKcCbm6GTARYxGaZ0NUisF9Ic3Zj1BRASYzKee8Wcw0QFSpzfoz5XATa4QinFgm+IekrAy7VmtIATb4RjoFho+HfjtCz+' +
        'SjqBATb2PjkCem5Ccdq+p6Iak8ATb0Mhh/aiy8VTg1Ww+Sb0ATazMgg+aiy6TPczcv/SbyATazMgh/bjz8VRe2fyCVh1ATbzNhhAbk17XUf3fzFWh0ATazNgh/bj06VSe2gyEUbyATazMgg+' +
        'aiy4RQdzev/TbxATazOgh/akz6RRh2xzEXl+ATb1QfjDcm08OWl6y5MXqCATb0PehBaju5LRi3qzKPW3ATazNce9Xho0HKcxmuBILxATaxLab4TfguDAVnwkwDClATaxIYY2Pbdq98PiGes8' +
        'AYASZxIXX2Padp77MhOes3/ZASZwIXX3RZfp89NjUhu3+eASZwIWU1OVan+7KhYgkz7hASbwHTO5/VSkA5LkSWZC4zAVh1B5HP3ZKLB2u4MXpEUu',
        'KAdKATKKMKMHKMFKLFKMHKOGKRIUWEUaFPbGKYILXIbcLscJicHWdGUdFafJbfJfiHjhFogGqgIvhJwhIogHihEmiGxgIwdJoeGmfEkgEkhEnhFshJogGiiHViFRhETgEjjIviJrgKggHYhI' +
        'chJegHegHegHdfIgfGobGiZHcaLXZIWZGYaHZZIYTJTHKTAN',
        'AAVACVAFUAIUAKUAMUAOTAPTAQTARTASTASUATUATUATUATUATVATVATVATVATVATVATVATVATVATWATWAUWCUWEVXGVXIWXJWXMXYPYZSZaTZaVabWbbVccUccScdRddPddOddOcdNccLcc' +
        'JbcIbbIbcJacLbdObdSceXdfbdfhefmefqegsegrehpdhldhiegeegbefYefWefUeeSeeSeeUeeVfeXfeZfeagfagfagfagfbgfbggdhgehhehhfhhghhhhhjhhkhhmhinhjohjohkphkphk' +
        'qhkrhkshkuhlvhlwhlwhlwhmwhmvhlthlrhlohkmhjlhijhiihhihhihhkhhmhhohirhiugjxgjyfkzfkyfkwekuejsfiqfiofhnfhmfhmfgmfgmgglgglggkggjgfjgfjhfkhfkhflhfmhf' +
        'nhgohgqhhrhhshhshirhiphhohhnhhmhhkhhiigfigbhfXheVheUheThdShdRhdRgdRgcSgcTgcWgdZhdehejifnigqiitijuhkvhkvhlthlrgkogklgjigjggidgibhhZhhYhhZhgahgbhg' +
        'chgdhgdhgdhgehgdggdggdggeggeggeggeggeggdggdggdggdggeggeggfgggfgifgkegmegndhodhmchkchichgcgfcgdcgccgacfZcfYcfXceWceWceWceWceWceXceYceYceZceZceZbd' +
        'ZbdZadZZcZYcYXbXWbWUaVSZUQXTNVTLTSIRSFP',
      ),
      register(519.6,
        'AVafXcgv/++AUYdZceu+66AUXcZbet/99AUWaXZft+22ATUZWYhu899ATRXWZhvy77ATSZVYiwy77ATUaVZhvy++ASUbUXfr344ASQWVWft0zzASQWTVhwzyyASQWRVj0wyyARPVPUizxzzA' +
        'RPVQWl2x11ARRXTYm4x44AQQWUZn6388AQPVWes+255AQOUVds/644BQNSTbq9477BOLQQXl5533BOKQQWf1144BPLRSal6644BPJPXgs//88BPKPWen4/66BOKQVei1///BOKQWdi0099BO' +
        'KPVcl1///BPKPXdl2566BPKPZfo0133BNJPWcl0133BNKQXel3633BOKPYfn0w11BPIOWdp1y++BNJOUal2t33BNJPUYj1u33BNKPVbo4099BOKPbfr1366BOKPafo19++BOKQaco1w99BNK' +
        'Qbep2y22BOKQbco10zzBNKQbcn1w44BOKPcbmz311BOJOYXjzvwwBOIOYXjzpvvBNJOUVh1lttBOJOXZm3qvvBPJPZap5vuuBOJOZZm6owwBNKPYZn8oyyBOKPbcq8t11BOKPWYny4wwBOJO' +
        'XXlxqssBOJPYYlwovvBNKPWXkymwwBMKQWXlznxxBNKQXZmyqxxBNKQYap1t00BOKQYbr2v11BPKPYcs50xxBPKPYct4xyyAQNSchu/033AVNTZeu/r00AYRWtrz+u44',
        'AP/d4trCIu/AQ9f6xqALoYAQ7i+3uCSGgAQ3kA5xDVNpAPwl/4yDjRnAPpl+40FofmAQlo/44JsioAQkqA45LvsqAQjk/44JrssAPih/42GmsqAPik+42HszwAQit+56M06DAQiw/6+S4AEA' +
        'QixB8AX7DFAPiyD+Ab6/AAOhxE/Ab7++AOixFDBdDNKAOjwEGBfJOTAOjuBEBfFQTAOks/B+aBSRAOlq+/8X+SMAOkt+A8cGaIAOlvAG+nbrXANmv/G+odqDAMpt6D6gh0CAMqs3D5ef7+AM' +
        'ot4F8jWB9ANmt7I/oM9+ANlt9J/oSABANks9G7iY+BAMkr8D4eT4/ANlt9H7kC6+AOlvAMCs6DTAOltAIBqxPZANkq+F+l2IqANks9H/o82yANlt+NCu/m3ANmu9OCurKAANnu+ODurFEANm' +
        't+NDtoDFANlt/NDvuGHANmsAMEwxJHAOmtDPJxyOMAPmuFPO12RbAPmtBNN43TeAOms+IK20OWAPmt9JJyxLSAPnuBOLy1OYAOouANKz4OVAOnt+JHw2MXAPnuCNL02TiAQouFQR54WhARou' +
        'GQS93WgAQovENQ80VeAOntAJM5yQUAOmt/GJ1tNNAOmtAHL1rMUAOnuCKO2tNXAPouENQ4yPYAQovHQW91RfARovJTgD3SkAQrvMYxD+UdAN02SefqGQFAE8AVhptTJ/',
        'IAIIAFIAEIAHOBHVJEYLEXNETNELLHQQFZUEbXEeYEeWEbWEfYEkaGibGbcETbEZcEhfGfgFaeEYeEcfEhgGjgHcgEZfEjgItgJfhFYgEchElhIlhIkgHjgGkgHjgGnhJsiKoiLckEjkIuhI' +
        'kiIfiEphKxfGwgIohKghFdhEghGkhIpfKveIyaGyRGuFIpAL',
        'EAYCAYBAYAAYAAYABYACYACYADYAEYAFZBGZDHZGIZIKaLLaNMaQNaRObTPbUQbWQbXRbYSbYSbYSbYTbYTbXTbWTbVTbUTbTTbPTbNScLScLTcMTdOUdPUdQVeSWeUXfXYfYYgaZgaagaah' +
        'bahbbhcbhdbgdbgeafeafeaeeaedadcadbadbacbaccabeabfbbhbcjccjccjcdjcdjddideidfhdgfdhddibeiYejWdjUdjTdjTdjUdiXdhZdhcegefggfghfgiggigghggfggdggcfgbfg' +
        'afgYffYffXffYffZfgafgbggcggeggfggggghhhhhhihhjhgjhgjgghggeggcggbggaggZggZggZfgbggfggjggnghrghtgitgirgjngjjgjfgjchjahjZhiYgiYgiZhibhhchhehgghgjhg' +
        'khflhflhfkhflhflhfmhglhgkgfigfigfigfjgfkgfkgfkgfkgfjgfjgfjgfjhfkhfmhfnhgnhgohgphhqhhshitiisijrijoijkijhijeijcjjcjjdjjfjijjiniirihtihuhhthhrhioii' +
        'kiihihfiheihfighhgjhgmhgohgrgftggwggxghygiygixgjwgjugjshiqhiohhmhhkhhihgghgdggcghchgdhgehgfhgfhgghghhgihgjhgkhglggnggoggpgfrgfsfgufgvfgwegxdgxdg' +
        'ycfybfyafyYfyXexVewTdvRduPctMcsJbqGbpCb',
      ),
      register(707.6,
        'ANZnwzuuANWeYm21AOWgdmyyAOWdbm88APXcam77AQYdan+9ARabYm//ASaZXl76ATbZXm12ARZXWmz0ARZYWn45ARZZYl34APYYXlz0ANWXXlvwANWWWluwANXZYn33ANXXWlwyAMWUVgwx' +
        'AMVTWjvwAMWXXoyzAMWWXryzBLUTRjnpBLUSRmpqALVUTpwxBLVTRmstALWUSmnpALWTSmmoALWTTlmoAMWSTmoqAMWSTloqAMWTTlsuAMWUUmuwAMWVVnuwAMWUVnoqAMWVUotvALWVUpyz' +
        'ALWVSntvBLVTRmoqBLVTRmqsAMWUSnopBLVTTloqBLVTTmqsAMWTSnwyAMWUUoy0AMWTTmvxAMWSTmqsAMWSTmprAMWTTmprAMWTTmoqANXTUmtvAOZTUoz0ANYSVmxzAOYSUmvxAOZTVmwy' +
        'AOZUVluwAOYTWlqsANXSWlrtANXSWlqsANXSWktvANXSWktvAOYTVjvxATfYXn//ATfjfsvxAQdlm1//',
        'AftqvJLiAessuGJgAbrwsENfAZszrELeAYt2tGOcAYv5xJbdAVu4zIrcARt2zFtaAMs0yCsaAIryx/tTAHrxy/uQAGsxz/zRAFswy78PAFrwx4ECAFryx5EDAHs1z+KEAGs2z9MDAFt3z5PD' +
        'AFu4y5RDAGu6x9SGAFv7v9NKADt6uzJIAEt7u0HGAFv9w9JKAGw+z/KMAFw+1+KNAFw/28JKAFw/36LHAExA57MHAExB68LHAExB6+LIAExB6AOLAExB6ARMAEvA48RIADw/3+PIAExA3AMI' +
        'AEwA29IHAEw/25GFAEx/36IJADyA36LRACyB32MLABxC44KHAByD69MIAC0F8BPPACyD6+NJACvB45LFABuB35LKACuB37KNADvC49KOAExE5BNSAFyG6ESUAGwF5BPJAGvD4ANCAIwF6CQM' +
        'AJwF6BQJAJsB18I8AKq+y6E5AKp+x5D6AKp9x5D6ALp9w4C7AMp9v3D/ANq+v2GDAUn/s2WBAQg+n5X9',
        'nAMpAKrHJtLIvMHvNHsOJmOLgOIZPFdUHfWHdYHaaGeZImhKffITYEaaGohLocLUUEaZHkgMjgLiiKfhJcgHcgHchHehIhjJhjJcfHhhJjiKhiKdiIgjKgjKafGcgHigKoiLiiKdfHceHggJ' +
        'hgKoiMtgJkgLifKqgKqeKidKhcJibKjbKkbLlXLmSLmCLjAK',
        'oAdoBdoEdpHdpJdqLdqMdrOdrPdrQdsRdtRdtSduSduSdvTdvTdwTdwTdwTdvTdvUduUdtUdsUdqUdpUdnUdmUdkUdjUdhUdgVddVdbVdZVdZWeaWebXedXedYdeZdeZdfZdfadfadfadead' +
        'dbdcbdbbebceaceaceabfbbfeceheekfelgelhelhejgehgeffecfeZefVdfTbfSbfUbgWcfadfdefhgflgeoheqhesgerffoefidgccgXbhUaiUZjVajYbjacjediheijfhkghkghkghjgi' +
        'jhijhhjhhihhihhhhhhhhghhfhhehhehhdhhchhbghbghcghcghdhhdhhchhchhchhdhhehhehhfihgihgighighighighighigfhgehgdggcggdggeggfhghhgiigiifiigjigjigjigiig' +
        'hihfiheihdiidiieiifiifiigiigiihiihiigiheihchhbghaghaghaghbghcghdgheghgghighjhhlhhnhgoignigmigkihiihghhfhheghdghcfgcfgcfgcfgdfgefhfghgghhghhghhgh' +
        'hghhghjghlhgohgqhgshgthgthgsggqggnggkggigghgghfgifgkggmggoggqggrgfrgfrffqffoffmfgkfgiegiegiegiegheghdghdgidgidgidgidgjdgjdgjdgkdgkcgkcgkcglbglbf' +
        'laflZfmYfmXemWemUemTemRdmOdmMdmJclFckAc',
      ),
    ],
    [ // i
      register(262.0,
        'AQru6/21tpov5//2///88/APsr1y67onkoy/y2/9////ARvsw6xtmfeqxrpzy////8AQrrxxxsghak2ogx84/9/7AQrrw0xshhcm1rgw4///96AStr0/x13iktvxqt2/+5//ATuw/1z1jogm' +
        '8zoz+/////ASu76x6yipip2wt18/////ARtv+1wxfhho2vm3//+//7AQou4wtmWdjlqql13/+//7AQms1xrkWeimpmj07+//+5APor1vrjUelmpnl15/8//5APnq0uskTZmmoml39/++94AO' +
        'ppzupkUYilnlh23//963AOoo0tojUXknnki4+//8+/AOmoxrpiSWnlmnjz/27/2wAOmowqmgSZmklqk0/6//30AOlnwpmfRWlllqk2/5//2yANnnuoogPUqjkii3/6/750ANqmvpnfQXmilk' +
        'j1+/57/3ANomupldRWmllml1/26860AOlmulhaPVkjijo2/07840ANoltpldQUljkjk2/9329yANrluoldRWljkjjy/416/3ANolsnlcPVljlkjz/455/4ANqltnkdQUlkllk0/432/3ANpl' +
        'tnlcQUkkkml0+354/1ANoltnjbRWjmkoo0/z6/9xANmktkhYQUikihp190375yANokrlkbPSkjimn18011/yANpkrlkbQUikjml051428zANplrllaPTjlklm05z356vANnlskkaQTiljln2' +
        '7z775xANqlqklbPRkkjmn42z45/xANplrkmbQSmnkmo69z537wANolrklaQSpmilp/7x+64uAOplrkkZRTonjlq641765vAOnltjjaTTmnihp69y66/2ANpkrllZRTpmjlp33x238vAOpksl' +
        'laSTnokjo522646uAOpkrlkZSUoolnu51y43+yAOolskjXSVnpkjr8zy832vAOolrkkYSToojmr81y844vAOqlrlkYRUonlmq63y66/2AOolskiWSUmolkr81y7462AOnlsjhWSTnokjt+2z' +
        '9770AOolriiWSSnnkir/2z/84uANolrjjYSToomos90w647wANolrkkZSSrplnr62u446uANqkqkkZSTrpmmp71x44/uANplrjjYSUrplkq92w647xAOmltigVRToqlgv//w6+/3ANmlrhhV' +
        'STpokir/6x/781AOnmrhgUSUopkgs/73/87zANnmrghWTTqrnjs99w835zANnlsjiVUXqqnjq93z957uANokrkiXUVmonko55t367rANpkrljaVTqrljo81v45/tANrksmjcYTorojn/2053' +
        '/4AOuktnkebUnpnim922/+/5AOwkvnkgcVpnnkn71068/6APrpznlcXZvqonw//3///wASp36pvojkx0xs///////4Aaloxxzdiqx/1v6/32/z42',
        'A/3tWRwZHd6YvnJEIpkCWyA94sQR2bEi8XtsIKOjNAR8AADxN//d/v+WYwQAQsKPaMACI0P+HiC8GanAZMg3vLSeABH0P+IjD7JbeBbMh4VWUlA/DyOtEgOzIQY6ZIZXUfUfA99xIfBFdtiz' +
        'TRra2QnoXcA87xDgEHhpl26Puj3Bi5BeA9D4jnOCG9q5Rm15P/QI+JA/LJpEh9IPfzRlrCRPW3LmABNLrHk+LWg2WqwLZWd6awAANKqHi+KTf3VnvLYUcyWvAAMJnEg7IOZ0RjpHUHawQrA/' +
        'KIjAd3ELSvMcj+P8UrHdA+JIkCe4EMSxOcjBQESoLoA/IKnGj+GPe6WjtLaQcxcwA/IMoIoBITm+apyRuSiAi2A/IMnInBITk+amxStOj/h3A+HJkDh9FOZ5TepGYJT2buA+HIiBe6BKX0Ob' +
        'kBMIQqTlA+GKkEk9COf2TfnFAOWyapA/GLlGnBGSn9ZtsN4Ul8g5A+GJjEi8DPd4TenEYOWxbxA+GHhBe4/LYyMZj+VCNoRpA+HHhBe5/KayNaj+aCOoMmA+GHhAc4/JYwLYh8aCOnGkA+FH' +
        'hAd5/JZvLag8aEQmMmA+DJjDi8AMh0QpmCgIcvXpA+CKkEj9BNk3SsoEiIfzYvA+CIiCf7ALd0QjkBeFWrNoA+DIgAd5+JaxNgi9a+SqJjA9DIhAe6+JcxOij9a+SrMhA9CJhBf7/JezPml/' +
        'b+StNhA9DIg/d5+HbxNii8Z2OpKhA9CIf+c49FXvLfe3Y1LnKeA9CJgAf7+FdzOig6m6RsQgA9DKhBg8/Gh1PmjBl/YuQjA9CJgCg7/Gg0Pnj/hBYuPjA9DIfAe68EdwMhg8b/QoIgA9EIfA' +
        'd58DbwLgg9a8OnKgA9DIfBe58DeyMii/e8QqMfA9CJgBg79Ei0OllDi9UsOfA9CIfBe68EfyOjiAh8QrMdA9CHeAd57DdwMhf9d7QqKaA9CIfBg68Eh0PkiAg8UuMbA9BJgBg79Ei2RmjBh9' +
        'XvNdA9BJfBf78Dg1Qkg+f6RrKbA9BHeAd67DcxNge7a4MoIYA9CGd/b46BZuKbb5Z3IkFYA9DGd+a35/XtJaZ4W1GhDWA9CHe/d57AbvMec7Y1IjHUA9BJgBg7+Dh1RkiBb8WpNaA9BJgAg6' +
        '9Cg1QihDW7UnKZA9AJgAf58Be1QggFL8TlIYA8AIf/e35/bvLca8K5KiEVA9BHd/d34/ZrJab4K1DhGVA9DGd/b23AUoHYZ0HyBgGTA9DEc+Y12+OnFSVzPvAcBRA8EDb9Ux06Hg/LPtOt8U' +
        'mLA8ECZ6Rtu3BY5FKmHp2Mc5A8DBY4Qqr0/W3DGlBetIU5A8BCa4UssyGb7JJrCdtN95A7+CX3YsuwHa2EOn8f7a+zA50nQ4flus+Qp/ZY0gaTBg',
        'IAOIALIEIIHGIJEIKFIKGIKGINFaYFcYEbaEbbEWdFaeFheEkeEjfEcgGXiHiiGogIagHZiHciFaiGbiGlgGpeIfgEdiEgjEjiEeiEekEhjEkhFlgGfgEfhEghEkgFhgEghEmgFofHmfGifE' +
        'gfEegEihEsfGnfHrhHpdIjeFffFbfGWfHVeFZcHiZJuMM4AS',
        'AAPABPAEPAGQAIQAJRALRAMRANSAOSAOSAPSAPTAQTAQTAQSARSARSARRARRARRARQARQARQARQARQARQASQASQASRATRATRAUSGWTOXUUZVZaWcbWebWebWcbWbbWbcWbcXbcYbdYcdZcdZ' +
        'bdZadZZdaXdaVeaVeZWfaYfaafacfbefcffchfdifejfejfdkfdkfdkfejfeiffhfggghdghbgiZghYhhXhgWhfXheaheeheihelhfohgpghngilgihgjegiaghYghXhgXhfZhgaigbihcih' +
        'ciibiibiiaihahiahhahhahhbhhchhehghgglggoggqghqfhpfimfijfihgifgjegjdhidhidhidhieiifiigijhijiijihjjhiihighjfijeikdikdikdjjejjejjfiigiihiiiihiihjih' +
        'khhlhgmhgmhglhgjgghgggggehgehhehgehgfhgfhgghfghfghfhhfihfjhfkgflgfkgfigfhggfggeggfhgghgihgjhgkhglggmggnggnggnggnggnghmghmghlghkghjggiggigghggggg' +
        'gggfggeggdggeggeggfgggggihglggpggrghsghrfiqfiofinfingingipgirgisgisghrfhpfgnfgmfflffjfeifehfegfdffdefddfdcfdbfdZfcYfcXfcWfbWfbVfbVfaVfaVeaWeZXeZ' +
        'ZdYbdYdcYgbXiaXlZXoXWrVWuTWxQV0OU5KS9GR',
      ),
      register(526.8,
        'Ackgttw6+//AhrjYpsy4//Ag5iZoqy2//Afuiaoryz/8AeqhZqszz/9AfniZrx53//AflnYnu62/8AflmZnu55/9AgklYox4z//AehmZpz40//AefpYmy93//Aehpdnt1///Aefoclu5///A' +
        'cgpdnw4///Acgrdny6//9Adfscm0/2//Adencly/2/8Acendnz/3/+Acckfns/4/4Acbjenp/0/6AcZjfor/y/1Acbidmv8y/2Adahgpy/x/4AbZigq2/x94Abblfqy/09/Acbkhq7+0+8Ae' +
        'bkeov8x+3Adclgos/1//Accmku//0//Acbljr2/z/4Adakfo08x7xAdblfpw+053Acbjhpv/172Adakfqy/05xAcajdnt+x5yAcbjhqz/07zAcbjhpw/060Acahisw/09zAbahjsx/185AcZ' +
        'hjrs/z8yAcahiqt/17zAcahgot/z9zAbZigoy/19zAcZhhnt/17xAcZihnx/07zAcZhint/060Acajiov/37yAcaihns/24wAbZigmt/47yAbZhhq4/38+AcZhjox/47yAbailpu/66yAbYh' +
        'moz/36xAcZgfnz+37xAcZgos4+294Aacjns4//95Abbijqz/693AcZhiqz+29xAcZggqy818wAbaijr0/580Abdmjtv//76Acmtjtv+///Ae2xzuv////Ai0xz97////',
        'ALklu3Mbz34ASkov1JYwN/AUJpx2KZxOrAVImw1HXxDgAVJkuzCSs1WAULktw9NntEAUMluv8IpxBAUMluu7IpxDAUKlst7QovWAUIkuxAXt4fAUJiz4Gaz+cAUKd5/La8WTAUKa5/KYEVZA' +
        'UKV6/IVGXJATKV9CJVSeHAULW9EPVTgIAUKU7COSSiGAVKU7BNPSlGAVLU7BOUQlIAVLT7CQpNjIAVKR6AMxLeHAVKR7/K2OeKAWLT/CN/WlOAWLSDENCYiMAUKRDDLCVdIAVLTDDNCXfNAW' +
        'MVBFPCZkSAWMUBEIDajQAWNXHHJMinQAWNYGIZKhqQAXMWAFW/YoOAWMT/EO+VkKAWMS/EL9UkIAXNVBHR+XpLAWNW/HR8WoKAWMV+EP6SjHAWLU8DP4QgDAXLU+GT5ShDAXMV/JU7SjEAXM' +
        'V+JR8RkGAXLU+HP4PjEAXLU/HQ6PkEAWLUBHS9RoFAXMUDITBWsKAXMUBHUBVrJAXMUAHTAVqKAWLS/EP6SnGAWMTBGQ7SmCAXMTFJSIYqDAWLSGHPJao+AWLR+BFEVg9AXLQ4/DGUgBAXLR' +
        '8DMGboGAXLR6CP9XoDAWKP5AN7UkBAVIK15FyLR1AVIMz6KwNW6AWKP09O0TjEAWKQy9OzSiEAWJNw5BwMW8AUHKv0z5DDmASFGy1t3r8iAQCCzXl0MyrAQeKGUdyMos',
        'pAInDGmJEmKElKEkKEkLElLEjMFiSFhVFiUFhXFdaHecHfbGddHeeHfeGefHeeHagHjfFlcEchHdiHfgGaiHfhGlfEigFbjHZkGfjGeiGdiHeiHihFkgEmfEhhFihFihFmfElhElhEdjHfiG' +
        'mfEkgEfhGdiHlfEjgFgfGXiFajHfhGgfGdeHWcGPVELHELAF',
        'qBhpEhoHhnJhnLgnMhmOhmPhmPhmQhmQhmRgmRgmRglRglRglRglRglRhlShkShkShkShkShlShlShlShlShlShkThkThkThjThiUhhVhiWhiWhiXhiXhiYhhYhiYgjYgjYgiZgiZgiZghag' +
        'haghaggbgecgdcgddgcdgddgedgfdggdggdgfdgedgedgdegdegdegdegdfgefgffggfgffgffgefgefgefgefgefgefgefgefgdfgcfgaggaggbggdgggggkfgnegoegnegleghfgefgcgg' +
        'cggchgchgdhgdhgehgfhgghgfggehgdhgbhgahgahgbhgdhgfhghggiggkgglfgmfgmfglfgiggghgehgcigbigZigYjgYjgZjgbjgcigeigfigfigfigfigfigfigeigeigdigcigcigdig' +
        'eigfhghhghhgihgihgjhgjggkgglggmggmggmgglggkggigghggghghhghhgihgihgihgihgihgjhglggmggmggmggmgglgglgglhglhglhglhgjhghhgfhgdigcigdigeigfighhgkhglgg' +
        'mgglgglggkggkggkggigghggfhgehgdhgchgdhgfhghhgkgglgglggkfgjggjggjggjggigggggdggahgXhgXhfYhgYhgZhgahgchgdhgehgfhgghgggggggggggggffgefgdegbegaegYdg' +
        'WcgUcfTbfRZfQYfOXfNVfMTfLRfLOfKMfLIfLFf',
      ),
      register(706.4,
        'BKUxrv2+AlXkou70Arbnrw4vAkbis2/9Acehr+//Abfen7//Aaffo5//AZhfp48+Abhfn2/9AXddg0//AWgfiy95AWhgi538AWmgkv77AVkjnx79AVpoux74ATkjjs7+AUjjip19AVilnu88' +
        'AVlgju/+AUofju98AUodev87ATled008ATngd2z+ATmihz2+ATmkix++ATjfks4+ATlfhv8/AUoioy/2ATngls2/ASlgfs59ASmnkq57ATkhkr36AUkhyt56AUgdqt0/ASleks06ATlkru53' +
        'AUljyu6/ASlfjrz/ATiglqx7AUjhnu/9ATifjv69ATjhmu68ATlnwx/+ATkrrw//ASkunw+9AUjt1x/9AUiv6v76AVjjlt7/AUlhhu/7AVmfft//AVlgfu+/AWnggw8+AWlght/+AWjggt//' +
        'AWjfis//AXkhkp80AWgfio/3AWghkq83AXefjp64AXdcho+4AYbbcl35AbaZam37AaZkb/w+Aadafy4+',
        'AyDOfCjkA2CPhEbnAJBMgGbsAE8GS6XoAC5DEuDMAD1CBn/NAE1DDogSAG4GHtqcAH8IKtogAI7LLvfuAK9OP5frAL/OOwdrAM/NKscuAM/OHudyAM3KDrezAOxGGkhvAPwEFgkuAPvC/djp' +
        'ANwFBegnAM1IDhcmAL5IDjbmAL3HAibmAL1F+jgqALzD6jhpALxC1hmkALyH6ckiAK9NGkevALANHoexAL1H8ejsAKzD5fjnAKyF8ejjALxE+cjgAMvCBdjnANtB+ZekALxEBagmAL3IIirr' +
        'AL1IJgpqAJ0JGckoAIzJIbhrAJ0JHgkyAI1JDehzAH2JDfg1AI4LUqp1AI2MXoouAJzLWlnvAJwHTil0AJvMMfm1AJwOKenuAJyRJecnAJzQIfSkAJ0PGfQeAK1PGiOmAK1PIjMoAK1NHiRo' +
        'AL0LHhYpAOyGFckmAOxECZhjAPxCBYhjAPv/AVfiAPt++QccAOt++OdXALw+9NsxAEz89O/yALv34ZC1',
        '3AM3CI3NE3SFvOHqOJpPJsRItUIdSGUQEbVFbYFdaGaaETaEaZFngKjgIcdFggHcfGYeEegGijIZdEgeHumHcgGWcEYdEffHnkKhhIghHtmInkKbgFfgHnkKfgHefGnkKijIhkIjkJgiHegG' +
        'ghHhhIigImhJjhIghHmiKqjJqiJqjJojKjfJebHbUFYFFYAH',
        '/Di/Gh/Ih/Lh/Nh/Ph/Qh/Sh/Th/Tg+Ug7Ug5Vg3Vg0VgyVgwVgtVgsUgqUgqUgpUgpUgpVgpVgqVgqVgrWgsWgsXgtXgtXgtYgrYgoYgiYgdXgYWgWWgUVgUVgVVgYWgaXgbYgcZgcagcag' +
        'bbgbbgbbgccgccgccgccgbdgadfZdgXdgVdgTcgScgTcgWcgacgedgieglfgnggnggnhglggjgghfgffgdfgcegcegdegefgggggggfggeggcfgafgYfgYfgYfgZfgbfgdggeggfhgghghhg' +
        'iighhgfhgcggZegXdgXdgbeggfglggpigtjgukgtkgpjgjigdggYfgWegVdgWdgXdgXdgXegYegZegaegcfgffgigglhgmignignigligkhghhgfggeggeggghgjhgmigqjgtjgtkgtjgrjg' +
        'njgkigghgchgbggbggcggdggfggihgligmignigmigkighhgfhgdggcggcfgegghggkhgmignjgnjgmjgkigiighiggighighigijgjjgkjgjigiighigghgghgfhgfggeggeggeggfggfgg' +
        'ghgihgihgihghhghgghgghggiggjggkhglhgmhglhglhgkhgjhgihghhgggggggggghggjggmhgnhgpigphgqhgqhgqhgqhgqigqigqigqigqigqigpigphgohgnhgmgglggjfgifgheggdg' +
        'ecgdbgcagbZhbXhaWhZUhZRhYPhYMhYJhYFgYBg',
      ),
    ],
    [ // o
      register(261.4,
        'EDTOju//+50wlps402////EDUSgu3778yrkrx76/////DDSWixx42/5mjq344/////ECQWhuz81/3fsm23//////FCPYiwx5367aor34//////ECQXjvy372yfms/7//////ECPUitz342ve' +
        'mt74//////FCPSiry222sdmpz2//////FCQRhrx33zscqny7//////ECPOfqy840raouz3////+/FCPPgqy3yvndkqz2/9////FCQQhpx2xsicirvz///9//FCRShpx0wqgdgqsx//+7//FC' +
        'QRhqx2wrkdgntz9/+7//FCQPgqx2wrnefmu1///7//FCQNfrz3wumekov1/997//FCRQhqy0vqhghryy//+6//FCSQhptxtocgervx/995//FCRNgsx0utlfipwz/8/7+/FCPLgsx2wuldkl' +
        't189/+5/FCQMgsy1wujejov286874/FDPKgrx1vvlcknu18//94/FCQMhsw0vvjeiqvz69+5//FCROirvytpdhgszy/+/4//FCROiqxxtpdgeryx/971//FCQOisvztsiggpw1/893//FCPN' +
        'hswyvulhfrz397+4+/FCRQjqtvsmYjaqx277/1//GCROiqrusmYibquy77+z//FCQNistvrodgcr02/784//FCQOistwsodgcrxz/6/4//FCQQjruvsmZgbrw2/894//FCPNhsvzvrjegnw3' +
        '/6756/FCONiqu0vrjbjjt165445/FCPPitvytpeheou1/98y//GCPPjtuxtpdienv1//94//GCQRksuwsnZhcsx2/95u//GCRRlrtvsmXhcpw3/96u//GCQSlrtvsmXjcpy5+98w//GCQSlr' +
        'susnXhbow2975z//GCPQktuvspZifpy3/+90//GCQSlttwtoYiesy3///0//GCQTlrtvtoYjdqv7879z//GCPUmrsvrmYiZow/25/y//GCQSlrsvsnXhaqu4/9+3//GCRTlrtvtnWhatx5+/' +
        '/1//FCRTlqtwsnXhasw8996v//GCQRjsuwrnYgbqy4//90//FCPPjttxtqegenx5/986//FCPPjtuxtqdhfoy5///9//FCPQjsvwsobhdq28//96//FCPQksuwroagdoz5/971//FCQRksuv' +
        'rnYgcqy6//81//FCQRkrtvsmYhcqy4//70//FCQRkrtvrmYidqy4//93//FCQQkstwsnZhdpw3//9+//FCQPjtuwrobheoz7//+8//FCQPjstwrobiho07//+7//FCQQkstwrnaheq29//80' +
        '//FCQRkruwsoZkerx79//0//FCQQlpuvtoZoesy8887x//ECPPhqv1y2emju95///8//CFONzss69ytq488+//////ANWZs19///14676//6//4/',
        'ALNGctNDo3PhNhbdq1kJVgANRKfxWr+7W01mk7jvxFUlARaSnCg2Q8bSHan11Wv/P8AUdYvJqCb7STYdGQRYLlCGAUdYyLwJh8URgiATTdNozNAUdZ0Q1OjCXXpmHYc1Wz2SAUeb3U4SkGcc' +
        'vuOfi8j/AVAUdb2V4TkGeZwyLfjCnCSfAVdb0T2SjDaVuzFWS/i9w+AUcZyPzOd5SPop8NS7azwFAUbZyRyOe8WRqn9SCCd5xIAUca0V1QiCeWvsFa6Jl+2WAUdb2X3RlGiZxwKfaOrFNeAU' +
        'db2W3PkHhZwwLgdLnBHgAUcb1V0MiEdUrtHaaGi7AeAVdb1UzLiEcSssFYZGk6AeAUed2X2PmJhWxzMfQQtAIcAUff3Y2QoLiYz4RgSWwEFeAUddzVyLjGfSusFbXLm81WAUcbxQsFd9TJli' +
        '8PU/WruIAUbbwPrDb7QHif6KT8UpuGAUbbwPrEc6QHhf6KT8WqsEAUcbxRuHfAVJlj7OU/awtKAUdd0XyOmHeSuxHbpOtBFbAUee2YzPnJgVx0LerSxIJeAUdd0VwMlFbRsvFZkMq95UAUdd' +
        '0UxMlFXQsvEXeKm73PATfg1VzOoHVUu1JXHYw+BUATegzTxMmESSrxFVDTq6BWAUdfySuKkCUPqsDTANm7/TAUdeyUvLkDYQqtDTBOoBCRAUee0VwNmFaUuwHWJStGARAUdcyQsJiBXOslBS' +
        'PJe40NATcZuLmBa2PFgXzFHuNpjAATcavPpGe8SIjh4NT4WvsHATdcyUuLjDYRqpCVfHmCAQAUee1XwOmGaWuxKZ4RvJOXATff2YyPpHYZw2OaEXzLQZATff2YzPqIXby4QcAa1JQbATff2X' +
        'zPpIXay2PdBa1MPbATee1XyOoHaZxzMc9UxMMaATef2ZzPpIaby2QdDZ0OMbATfg3Y0RrJYdz5SfGf6SQkASgg3WyQqHSbw1KaFd4MQqASfe1VwNoERXuxJYGZwHLbASee1WxNoFTYuyLYHa' +
        'zHLdATfe2XzPqIXZw0PbGa1MUgATed0VwOoGZWvsJY8QvMPXATcbxRsKkCVRqm+QsFh+3NATcbyRsKjBUQpm9PrGi+2OATdczTuMlDXUspEWxLqIDSATdd0VwOnFaXvuKZ0NsIJWATee1XwO' +
        'nGZZwwMZ+RvMJXATee1XxOoGYZxxNZFUxTLaATee0XxOoGYZxxOZCTvNIaATee0XwNoGYYwwMZ8OrJGcATdd0VvNnFZXvtJZ2LoFJdATdd0VvNnFZWvtIZ4LnHNbATdd1XwOoHZXwuLYCNpJ' +
        'ScATff3ZzRqKab00QbHXvOWjAUhh5c3TuOad35TdKg2TetAVhi6f2TwNaa43UdLf5ctwAWgi48oPwxaM51nk31tvu2AZegS5kOeua9JknytFjzyB',
        'IALIAOICPJHLWLIcOHePEeRFaTIRUEaYHhbElbEebFcbGaaHkbFqaIbdISdEVdFSdEXdGieEheEZgHceIvfHpfIdgGggEmgEVgILfHZiIdiGkiFniFriIqhHihEliEshIyiEqiHpiGqgHghF' +
        'YiGbhHfiFghEjhEkhEkhEhhEehFehFhhEmfFodHnWLeFNVAQ',
        'AJbAJbAKaAKaALaALaAMbAMbANbAObAOcFPcJQcNQdQRdTRdWSdYTdZTdbUdcUddUddVdeVdeVdeWeeWeeWeeXedXecXebXeaXeWYeTYfRYfRYfTZfVafYafabfcbfdcffcfhdfjdfldfmdf' +
        'lcfjcfhdffdfedfddfddfcdfcdfcdfadfadfadfbdfddfgdfkdfndfqdfrdgqdgmdgidgeegbegYegWegTegSegRegSegUegVfgWfgVegTehSehRehSehUfgXfgZfgcfgfffifgkfglfgkfg' +
        'hfgefgcfgafgZggZgfZgfZfgcfggfglggrghvghxghwgiugipgilghighfghdghdghdhgegggggiggkgglggmghkgghggbggVggQggNggLggLggOggRggVhgZhgbigdigdigdigeigfighig' +
        'kihmihnihnihnihnihoihpihrhhthhthhshhqhhnhhlhgjhgihgihgjhgkigligmhgnhgqhgshgvhhxhhyhhyhhxhhvhhthhrihpiioiioihpiiqiiqhiqhhqhhohhlhhihhghgdhgbhgZhg' +
        'YhfYifYhfZhfbhfchfdhgehgfhgfhgfhgfhgghgghghhgihgjhgkhgkhhlhhkhhkhhkhgkhgkhgkhhkhhihghhgghgfhgfhgehgehgehgehgehgfhgfhgghghgfigfjggkggmggnfgofgoeg' +
        'oegodgocgnagmZflYfjWfhUeeRebOeZLdXIcVEb',
      ),
      register(523.6,
        'BHo2pl92+//BHt9umw////BGu0tlv+///CFs2xjw/6//CFs4wj3/3//CFs6yh2/3//CFu9xh9/4//CFx/xg+/1//CFs/zk6/7//CFsy/s0/8//CFsz4o3/7//CFr3zlz/4//CFtyzm0+4//C' +
        'Es0ukw61//CEqyvkv52//CEsxujx95//CEp0vjx80//CEo2wkx+2//CEozxhw+3//CEpzykx94/6CEszuiz/4//CEryvhx/5//CEszuhz/3//CEp0thz/5//CEpyrh0/8//CEp0uh0/5//CE' +
        'p0ug0/5//CEo1sh1/6//DEpztgz/2//DDs6siz/0//DEp3rhz/6//CEn5qfz/57/DEo6qhy/2+/DDt1phy/59/DDp1shz/z9/DDn4rhx/29/DDo0vjx/z/8DDr2shx/4+/CEp0sgy/2+/DEp' +
        '2rhx/2+/CEpyvjw/y9/CEq1ugw/y//CEp0vhv/z97CEq0yi0/3//CEpv1jx/06/CEpw0k0/v5/CEpyzjv/r/6CFqv2jv/u29CFqtxjx/w29CFpwyju/t47CFowyhw/z8/CFouzjy/05/CFot' +
        'yiw/y3/CFqu2jx/x6/CFqu2jy/z7/CFrx1ix/x6/CFrv1iw/z8/CFpxzhy/x9/CFow1jx/z8/CFow1ix/07/CFnw4jy/3//CFm12k7/8//BGo4yn2/8//ASz//z///9/',
        'AF8Vs6UEOp/AF8ptAOIjMBAFAswAQGpRDAGExz+SztUhAHH318RzuPjAHI808N0vKAAGHBy6G5tD8AGF8v2B1o/5AGH6t2ItnEWAGM5n6QrqTYAGN5K+KnrQVAHO5F/HhpORAHO5HCHhrQPA' +
        'GN5IDHhoUQAGN8LHJiqYWAGN+NIMluZXAGK8GFIirNKAGK7EEGgpPWAGK9IHKiqWaAGL+LIKjsWaAFK+MJMmxWbAGI/NKPpzYaAFH+KJMlwVaAFFAJJNmxUaAEEAKKPo1WeAEE/KKNn1VbAE' +
        'F/JJMkyTZAEG+HILhvRVAEG9FGJesOPADD9DDEZoKIACB8DDEZoLJADD7DFGdsMMADE7DEEcqLHADF7ECDcoLKADD7CACclGDADE8BBBblFBADE8DBCblHEACD8DDEdoKHACB8DEEcpKHACC' +
        '8EDEbpJFACD8ECEYnJFACB6B99SgC8ABA5C9+ThC5AAA7FCEUmLMAA/8MGIEqTWAAA7NDDNrVSABC6MB/NsVOADE8SGJJuXkADE9TIMBvXsADE8PGGJsVRADD9PHHJrVTADC+TJOAtXdADD+' +
        'WKQ/wYjADD+VJP+wXdADE+TJO+uVdADF9QHL7sTHAEF8MGI+rSGAEG8MGJ9rQAAEH9PHL2sRJAFJ+QIN2tTUAGK/NIP7vTSAHKCCFLJtIOAHKL7A4QeGMAGMU4/zVdbQ',
        '3AI3AF3AE0CEtFHlIKeKHcNGfQIlVKfZHdbGecHZgEfgIhgJgfIffIjhKfiIjiKogJhgJkgLofJjgLkgLkfLhgJbiFfhIkfLdhHcjGcjGfiIbiGfiIfhIehHbhGVgEYhEdgHegHchGahElfK' +
        'mfJdgGhfJndJmeKkeKlcKjcKicJjdKlcKocIqbHrXHqJImAL',
        '/Ad/Cd/Dd/Fe/Ge+He9He8Ie7Jf5Kf3Kf1Lf0MfyMfwNfuNftOfrOfpPfnPflQfjQfiQfgRfeRfdSfdSfcTfcTfdUfdUfeVffVfiWfkXfmYflZfjZfiafgbffbffbfecfdcfdcfedffdffdf' +
        'eefcefaffYffZggaggbggdggfgghhghhghhgghgfggfggggggggffgffgefgfgghggiggihgiggigghhgghgfhgfhgghghhhjhhlhhnhhoghoghnghmghjghhghhghhghihhkghmghoghogh' +
        'oghnfhlghkghjghjghkghkghkghlghlghkghkghkghkghjghhgheghchhbhhbhhchhchhdhhfghhghighkghjfhighgghfghdghchhbhhchhcihcihcihcihcihdiheihfhhfhhehhdhhchh' +
        'bihbihcihdhhfhhghhghhghhfhhehhdhhdhhehhehhehhdhhbhhZhhXhhWghVhhVhhVghWghYghaghbggcggdggeggeggeggeggeggdggdggcggbhgaggZhfahgchffgfigflgfmffnffnff' +
        'mffkffigffgfdgfdgfegffgfhgfjffkffmffnefoefoefnefmeflffkffkffkefkefkefleflefkdfkefjefjdfiefiefiefiefiefiefiefjefjefkefleflefmefndfodfodfpdfqdfqdf' +
        'qcfrcfrbfrafrZfrYfqWfqUfqSfpQeoNenJdmFd',
      ),
      register(700.4,
        'AaxyclmnAPkdqx/1ASkfi/64AQlhe/x5AOkgc/0+ANjgX7w/BKhfW028BIgeWw42BIheXy30AKjefx4yBIigf271BGifax25BJmde22zBFldYu/3CFldYt73BHkcey72AKofgw50BFkdk0/y' +
        'DDkdlx48BGmdi18zBHndex34CEndgqt5BGqbct2/BKrdZu04BHnddty5CFnbdry6BHkZZr17BIkZYq16CFjXbpw5DDiYeov6CEiYfov+BGjYepz5BHiYbqx9CFgWeqv/CFhXeru9BHiYaty/' +
        'CFiYdpy/CEjafqx/CFkZdsw/CFjacs2/CFiaXrx/CFibUrx/CFhbTqu/BGibUtw/BGicUvy+BGicUtz/BGidVu2/BHjcW01/BIkeX0z/BHjcVwy+BGjcUuy/BGjcUux/BHkcW0x/BImcYz0/' +
        'BHkbVww/BGjaVxz/BHiaUwy/BHiaUuy/BIiaVwx/AKkbXx4/ALldXy6/ALjfW01+ALk8jz1/ASvwt+5/',
        'An0OBBeAAozO7+UHApyN05LOApwLz2IOAouIyxFKAotFxwEGAptEyzDBAruGz3/DAsuJy58HAuvLy98KAuuLy8zJAsuMz4zKAsuNz38MAtvO15COAuxQ6+iTAswQ4/1QAtwQ7CBUAvzQ9CwV' +
        'Aw2TGKlbAuzTGIVcAtxUKMefAv0YQRlrAt0YPPjrAsyXMNclArwUKHXfArxTHFWaArwPDCTOAswMBBRLAtwLB+QKAvzOECUVAu0ODCWUAsxM/9RLArvJ96MKArwJ86OIAsxLA9TfArwLA9SS' +
        'AswLA+U7AtxPCDb6AsxRCDY0AsxQ9ASqArxO57LhArwM45JmArwL33KgAqvK32MdApuK20NfApvK21OgApvM44RlApvO46PoApuO35OqApuN44PqApuM44SpApvO56TqApvQ6+TqAqvR7ASp' +
        'AqwP68ShAqwO56RhAqwM24QeAqvM13PbApuMz4NaApvNy8NeAouMx7KfAlrIu0BcAelFr6sPAbfNm+kK',
        '3AJ3JI2WJxYKrXJkTGgSEgUFkYGtiKmiHecEkhGZfEXgEjhGqpJfnFXiEiiGgkFWfEffFomIgjFbeEmiIpoJekEXfEYeEddEifFcdEccEjgGdfEbfEfhEefEdfEefEcdEfgFhfFffEfeEljH' +
        'mjHikGdeEfgEkjHomIilGhjFijGjiGmiIpkJpjInaIlGHkAI',
        '+Ca9Ha7La6Oa5Ra4Ta3Va3Wa2Ya1Za0ZazaaxaawaavaataaraapaboZbmZbkYciYchYcgYdgYdfYdfYegYegZehZeiaejbekcdnedpfdrhcticticsjcpidmidjheggfeffeffgffigejgd' +
        'khdjidghedhfZggWfhVfiVgiXgiZgibghfhgjienjdqkcrlcqmcpmdmmejmfflgbkiYkjXjkXikZijdhighgiifkieljejjegifdhgZhhXgiWgiWfiYfibghfggjhfmieojdokdokdmkejje' +
        'gifdhgbggbfhbfhdfhfggiggmifokeqleqlepmfnlfllghkgejhaiiYhjXgjXgjXfjXfjXfjYfjZeibeicehdegeeggeghefiffhffgfgefgcehadhadibdiceheehgfgiggjgfjgfhgffgg' +
        'dfgcfhbfibfibficfieghfghfghegheghefhefhegheghdghdgidfidfidfiegiegidfidficfidfiefifgifgigghgghgghhghhgghgggggfghefhefhefhffhgghihgkiglifmjenjenje' +
        'mjemjeljekjfiifghgfggeghdfhdfhdfhefhfghghhihgjigkifljfmjenkeokenkemlekkfikggjhgihgihhihhihiigiigiigjigjigjigjifkifliflifmifnienieoiepidpidpidphd' +
        'phdpgdofdoecnccnacmYcmWclTclQclMclIbkDb',
      ),
    ],
    [ // u
      register(262.8,
        'ATk27////////////8////AOnu18////3///////////APxk46////y///9//9////APui68////0///4//8////AOti38////x///3//7////AOph6///9/y///7//7////AOli+/////0/' +
        '/9////////ANgi79//+/3//9//4/////ANgj4////96//6//w/////AMjhz///+1+//v//8/////ALigv///5z8//v+///////AMffw8//873//y//2/////ALegx///5z5+/v+/5/////AM' +
        'ffu//94s89+r////////AObiq6463r77zy/6//////AMffu//94s/87t////////ANfjw6//4s786z////////ANbir//90r55yz/8////+/ANeiw57/3q665z//+/////AMegx0351r/68s' +
        '////////ANcgw0662s/6+r////////ANdht1871s/7+t++//////ANdix2893s+89w967/////ANZhr2040t765z+7//////ANbfsz332s+47w53//////ANdgq5++3r/77w989/////ANbg' +
        'r1045s/5/y73//////ANYiszx4yr6331////////AMZhw5470s759w9/9/////AMcit269zt+29r9///////ANcgq0551t946v8/7/////ANZhr0y3wt5440//////7/AMZip006zt545y+/' +
        '////8/AMahr8560s724u9///////AMbgq1y51r415w////////AMair1z91r334t9///////AMZit105xs525v9///////AMbjr565zr748s7///////AMbgs003xt725v9/////9/AMbir2' +
        '03vu522x//////9/AMbhs523vt325x9/////9/AMdgr7/+zs/36s+///////AMdjq135xt724v////////AMdhp655xs703t//+/////AMdir246yt724t////////AMfjt/77xt/34u////' +
        '////AMfgr594xu715u////////AMegp47/xx/35s9/8/////AMdhr016xv+46s//+/////AMfjry13xu823w////////AMffr145xu825v////////ANegqzz1uv713w////////AMefr116' +
        'vs734v////////AMefqz52tu+33v//9/////AMfgty33uu+46y//9/////AMfht056vt/57t////////AMffr06+vt/46s++9/////AMgfpy03wt+37w/9+/////ANegq254xt7440//////' +
        '+/AOcfr304uu8213////////AObgr925vt610w//////6/AOdgw95/xt/+90////////AMhk0///96////////////AOlk5////1////////////',
        'AAGcOhj7Du93H5qKe/e011A8LVNgbKwv7gY5treIdv04A7NSNfUJw19MY5ABaZghubA7ORQgYPz/FOgADIkikU5dA7PSVhXX1BLOkGHMuoBSvCA7TTYpUe4DNWuLIQvmMT4GA8ZUeyXb/RTt' +
        '/WLgYmUIwIA9aWr2cMEgZ3Egg/XJLLqCA+ba24fXM4g62/cATO7Jo5A/fhAGveoFAh8IW0TRuAg1A/fhBI1mrJAi/NW3yRqHrxA/ggBC0rqJAh/PU6yNxX2ZAAhiFG6sxQIrLagH3n/f+QAB' +
        'mkJgEv4RS1dcqc/vIpWQACsnNkHxBPe/mb1l1JuesLACqmOYFu/Mg9iX1fsCijjQACsnQNBuANk/la3exLrOk8ACvoQNCxBNkAmc5fwNrJi0ABtmNTAt/Mi+ha1ewEkEfcAArmFXBs9Nh9ca' +
        'zefBf6dgAArmDZCt8Oh7adwdhEj1ZjAAsmDZ/t7Pg5ahvYxGd2ZmAAumEaDt8Pl8elySzIg2csAAwoIeJvAQp+iq3T1MoDg7AAwoGgJuAQp+gp2W0NqGh6AAwmGkSx/Qs/fo2ZxNwPg7AAyn' +
        'GkT1EQtCkq7a1OwYg3AAzoHkR1EPuDmq9W6Ouaa1AAxnGkQz/Mr+dh3Q4JpDTtA/vmDiNw7Kl5VfvOr/aBSgAAvnFkPw8Ln6YiwOrAwTcgAAyoGlQv/Mq9clzWt8vReeA/ynFjQt9Ko6ZhxU' +
        'm7oMgTA/ymFkQt8Jn7YfwUm+sNjBA/ymFjPt9Kn+agyUmCtMj4A/yoGkRt9Lo/bhzVnDqMeFA/yoEiQt+Kp/ahyVq+jFduA/xmCfMr9Kn9YiwUq9gEdtA/vnCdLr9Jl8ZgwWnBkKfJA/woDe' +
        'Lp9Jl8ZdtYmBoLfMA+wnDdJn7Ik6VcqSg7hHeQA+vlBeIq5Jk6SbnTX2Z7XcA+vmBeJr7Il7VapTX4c5VaA+voDhPs8Il8WZpUe5jEbXA+vnCfRs7Il7TZpRi6gFbjA+voDbRq6Hj6SYpRh9' +
        'hAbnA+unCYMp4Hh5RYpRe3Z4UhA+tnAZJp3Gh3NYlQbzV2QYA+tm+ZHp3Gh4OWlTc1c5VpA+vn+aIq6Gk6RXpVg4d3axA+vnAaHp6Gk5SXpTk4a0ZkA+vnBcJp7Fk5SWpVl6b2UdA+vnBbJo' +
        '6Fj5SUmTf5g5UYA+vn/XCk5Fi4SUlLe4gEhtA9vm9VAi4Df2QSkDf5dmAVA9tl9V/i1BczLOeCZzRtLYA9tk9WBizBbyKNcDXvPyNXA9uk/XEk1Be0NOfEd0U3RdA+wmAYGm5Di4STkCi6a6' +
        'TRA+znDdIn8Fl8Xgtum+hHaLA+0oFhIn7Fj8Ykqll5fJdGA+zmIdFi4Dd4Wgf8XwWDbBA+oQWMKe2Bb2Tbk+VuL5DKABhFsBhbYqfHRWf+brnSNI',
        'IAOIAJIGFIIEIJFIKFIMHIPHQTGdWEVaFOdEUeFffEvbEgbEodEwbEmbFfdEdeEagEggEoeEffEhgEjfEqgEifEbhEehEsgEoeFjgEkgFlfFkgFehEikFoiEkhFZkEdkEgjEehEdiEdiEXiE' +
        'bjEghEehEgiEihEhiEghEajEcjEfjEjiEpgEteErZHhJMRAS',
        'AAdACdAFdAHdAJdALdAMdANdAOdAPdAPdAQdAQdAQdAQdARdARdARdARdARdASeASeASeATeATeAUeAUeAVfDVfGWfKWfNXfQXfXYfbZgdZgdagcagabgYcgUcgQcgNdgMegOegRfgTfgUfg' +
        'UfgUfgWfgZfgffglfgregvegvdgsdgmcgicggdghdgjeglegoegrdgudgwdgwcgucgscgpcgmdgkdghdggegfegfegfegefgdfgbfgbfgaggZggZggZggcggggglggofgpfgofgmegkfghfg' +
        'ffgdfgdggfgghggjggkggjggjggkggmggpggqggpggmfgkfgigggggeggcggbhgbhgchgdhgehghhgkhgoggsggtggtfgrfgofglfgkggjggjggkggkggkggkggkggkggkgglgglgglggkgg' +
        'jggigghgggggehgdhgdigfigiigkigligmhgohgphgphgohgkhgghgchhaigZjgZjgajgcjgdjgeigeigfiggighighigghgehgdhgdhgdhgchgchgchgchgcigchgbhgZhgXigVigVigYig' +
        'bigdigfigghgghgfhgfhgehgehgehgehgfhgghgihgihgihghhgghgghgghghigihgihgihgfhgdhgbhgahgaigaigbigbigcigcigdigeigfiggighigiigjhglhgmhgohgpggqggrfgsfg' +
        'segsegsdgrcgqagpZgnXgkVghSgdQgZMgVJfQFf',
      ),
      register(530.6,
        'Abx/x31/965AK43o58////BGy/twu/+//BHv/lty/+//BG39kyy////BHu/myt////BJs8ozr////BJp5pxs////AKn6qws/7//AKo+qxt////AKn/tyw/9//AKo/txw/7//AKp8vyv/3//A' +
        'Lr/uux/4//ALr/vxz/8//AMt9pu1/6//ALo/rw0////ALp/rx3/6//ALq/ux7/6//ALm7qy3////ALk7ov3/+//ALn5tw7/4//AMm9ux8/8//ALm8pw6/6//ALl/rw9/4//AMm6rw6/5//AN' +
        'm8nv5/5//AMm8ow8/3//AMl7ov8/5//AMm+lu4/7//ANl+mu3/3//ANl/ov5/2//AOl7nv7/8//APl/mv6/6//APm/lv5/8//AOm/lw4/+//APm/lw5/4//AOm/nv6/7//APm/jv7/5//AOm' +
        '+kv5////APm/kw+/5//AOm8ow//7//APl7lt7/7//AOn+pu6/+//AQn+nu6////APm/mu7/8//AQm/mv7/5//AOn/mt5/5//AOp7pu6/3//ANq/pw7/3//AOo9ju8/8//ANp/it+/8//AOp9' +
        'jv+/6//ANo6lu7/3//AOp8it//6//AOq7nu8/5//AOs6lu//4//AOs8mv+/5//AOs6ov6/3//ANv+tw5/5//AMu/203/9/9AMv/131////ASy/06/////AR3/9/4///8',
        'AHCn3PT1JszAJLo2DIQCklALLsy+ETlmjAKIcy9+QYxsAJJZx52PQspAKHQz22QSxaALGS315NVCbALGb5y9NqEqALHf91DRx00ALJiC6JZ5z9AKKlE+NdA8TALLmICRnGGZALMlLJVoLHtA' +
        'LNiQLTkOnxAKMzUPUmQryAKK7XUbrUpqALK9ZWgwl/rAKKEbYhtq+vAKIBebjoxIYAJE9gfpTvUbAHD9gfoKvPXAGE8gel7xIMAFC6kgo+yKGAFB4nktN1LBAFB5pmuO2NGAFB7rpzR3PLAF' +
        '/8rq3Y5MOAF/6rr4a6KLAF+7rr6e7OPAF95st+iBUWAE94vwAjCTUAE+2wx/jAWQAD93xxBgEciAE94z0DoEciAE8503GtIgmAF86z2FoHehAF8302FgHbhAF83z0ClGYdAF7102DiHZdAF8' +
        'v02D0KbfAF8vz1ECITaAE8wxy9WDQVAD72vv6W8MRAB71tu3X6NKAC6yuv4c7OJAD51tt3Z2IGAE61sr3gzB7AG67poyYt5YAH7+mksDozRAH8+mlmHn0UAI8+mmoQs79AJ68jkpYs33AJ66' +
        'jkoTqz2AJ77kmqNnwEAI8+lmnOq0GAI9Bkji8ozBAI9Ciih9nxFAI9AihjClwHAI+/igiDitAAGA/hed9ep2AEBCcaW5ZjpADDQPRQyXrhACHZGGNN6sXA8MXF9GKCpF',
        '4AK4GH4NE4WE4XF4TI1OItOEoOEnUEiWEhYEhaEafFYhGciEifEdiEdiEleEkeEaiFfgEjeEdgEdhEkfEggEghEocEjeEdhEfgEifEobEkdEgfEehEkeEjfEggEciEbhFVkHdhEggEghEeiE' +
        'alFZnGjjEngEliEglEgjEfkEgkEfjEcjEXjHThISaIVGJcAJ',
        '/Bj/Ek/Il/Kl/Ml/Pl/Rl/Sm/Um/Vm/Wm/Xm/Ym/Ym/Ym/Zm/Zm/Zm/Ym/Yl+Xl8Xl5Wk3Wk1VkzVjxUjvUjtUjsUjqUipVioVilWikXilYinYioYinYikZiiZhgahgahhbhhbhibijbiici' +
        'hcifdhdehbfhafhYghYghYhhYhhZhhZhhbhhchhfhhhghighighhghfghehhehhdihdihdihdihehhghhighlfhmfhneimeikfhifheghcghahhahhbhhcghfghhfhiehjehjfhjfhifhggh' +
        'eghchhbhhchgehgggghggjfgkfgkfgjfgifggggggggggggggggiggkfgnfgoegoegneglegjfghfgfggeggdhgchgchgdhgfgghfgifgifgifgjeglefndgodfndgmdgldgkegjefifghff' +
        'gfgfggfggehgehgggghggjfgkfgkfgjfgjfgjfgjfgjfgifggggeggdhfchfchfdhfdhfdhfbhfYifWifVifVifXifZifbhfdhffgfhgfhgfggffgffhffhfghfghfghffhgeigeigdigbjg' +
        'ajgYkgXkgYkgZkgbkgdjggjgjigmhgohgoggnhgmhgkhgkigligkigjighjggjggjggjghjghiggigfjgfjgfjgfjgfjgfjggjggiggigfigfigeigeigdigcigbigaigYigXigWhgVhgUgg' +
        'TggSfgSegSdgSbgSagTYgUVgVSgXPfZLfaHfcCf',
      ),
      register(707.4,
        'AMnrt+/9AP7ml9//AR6ip38/AU0huy+/AVwftt0/AUwcpsy/ATwdrr29ATvdssy/ASvdtuy/AUvhuy2/AUqfw1z8ATmfq3z7ASnil8+/ARngl+4/ARngk/5/AQogq+99AOmfr6+/AQoht7//' +
        'APogv4//APoen//+AOndp5//APnet16/ARpi319/AQnfu79/AOodjx65APofp088APofo387ANmclw/6ANmen321ANmdm597AQojz139AOogo437AOphn/27APqgo/6/AQrfo/4/AOocj/47' +
        'APqel52+APobl2z9APpdl/18AOpel4z+APpdm50/AOpck55/AOtdhz3/AOtdi479ANsZh///APsci5//AQsen+//APtck779AOrcm///AQrgp///ANrciy/9ANobg4/6AOrbcx/9AOpabv66' +
        'APqdd3/6ANqbbw/7ANpaaw/8AOqabw86APpacx//AQqadz7+ASpcg12/AVqcgz9/AWtkq05/Acyv/789',
        'ArVR7iz0AuTU7t3TArCUt42VAo7Tky0UAn4Tfv1SAo5Xgx5WAp7Zj2BcAp8al5HeAr8Zq+MjAt8UxGSoAu6QlDNhAw3MZ4EaAy2LV0GaAy1LTAJaAx1LRBGZAy0MQ6GcAxzKM09TAxyMP3FW' +
        'AwyNP5RcAwzMOzRbAwyKJxIPAwyKG0HOAy0OE4RqAy0ME2TkAyyICyMZAxwIDvPcAywICpSbAxvFAfMSAxvD/cHPAxyGBHMQAz2KAyWjA01LClTgA0zMFYTiA11PKOTqA13QMGVsA13OLFSl' +
        'A04NMBRlA05NNATmA16ONDXrA26OMFXqA16OMHWmA14OKIUeA23PKMViA22PLQWmA13QNWNoA25ROXhxA27TPOd2A25SOISpA26SPQUqA48TOWe5A33PKY0nA11OKW1kA00OJWihAzyLHSgh' +
        'A0yKERYnA0wHCPRgAztFANOYAyuFALJUAyuE/L6UAxwD+O0XAxyC8TwTAwzC+XtrAo2DBe3sAi6HFl92',
        'yAIoALhEJZBFTAEPAEOAEPAESAEkQJfQHbOGnYJkYKfYHicJaYFgbIdaHcYGZXFfZHpeJjdJZaFebHddHXZEbbGdcHnhKehHehHkkJjjJehHdgHbcGhgJihJkiKjhJikJflHekHjnKooKgmI' +
        'imJtoHfmIfjIhlJdiHpoJknKhlJhkJjkJliKoeKrUItAIuAJ',
        'yAhvCgsFgqHgoJgmKgkLgiMggNfeNfcNfbNfZNfXNfWMfUMfTLfSLfRLfQKfPKfPKfOJfOJfOJfOJfOKfOKfPKfPKfQLfRLfSMfXOfdSfhUfkWfkXfjYfhXffXfcWfaWfZVfbWfeYfhZflbf' +
        'ncfpcgpcfncfkcggcgdbgdbgfcghdgiegjegifggegdegbdgadgbdgddgfeggeggegfegeegddgcdgcdgccgccgbdgbcgacgZcgYbgZbgccgedghegkfgnfgpggqggpggmfgjfggfgdfgbeg' +
        'ZegZdgadgcegdegefgffgeggdfgbfgZegYegXdgXdgYdgZdgaegaehaehbehcfhfggigglhgnigmigkighigeigcigbhgcigeiggjghkgjkgjkgkkgkkgjkgjkgikggjgfjgdigdigdigdig' +
        'dhgchgbggbfgbfgdfgfggghghhgiigiigiigiigjigjjgkjgkjgkjgjjgjjgijgjjgjkgilgilghlgglgflgelgdlgdkhdkhdkhelhflhhmgjmglngnngnngongnnglngjmggmgelgelgflg' +
        'imglmgpngrngtngsngpngkmgfmhckhajhcjhfkhilhjlgilgglgekhcjhcjhdjhgkhjlhmmhonhpngpnhmnhjmhjmhimhhlhhlhglhglhglhglhhkhhkhikhikhjkhkjgkjgligmignhgngg' +
        'ofgpegqdgqbgragsYgsVgtTgtQguNfuJfuFfuAf',
      ),
    ],
  ]},
  // f7
  {lead:true, vowels:[
    [ // a
      register(258.2,
        'BcOVMXegpirScWZfeeZaqgBPMQbeuty+snszu3zwnw/4EPGGMhhmqroehonrzu/74/FPHGGZflopmcfllv3lfnw2GPHGGYelopmbdkjmtifov2GPIGGXclooncdnilvnipt0FPIGGXclonmb' +
        'bjhlsnkptyFPIGGWcmonnedkhmvqkov1FPJGGXcmnnndclimtnhjpyGPJGFYeommnfelhkusmqy3FPJGGZfnmmmdemilspmqv2GPJFGahnmnmcchehrokux1GPJFGahmlmmcbiglrkiw23GP' +
        'JFGbjnmnkabheiqnls11GPJFGbinllkbchdjtqmx35GPKFGbinlmlcegclunhqy4GPKFGbjplmmeejenvnkqx6GPKEGciollkcdgdowokv45GPJFGcjolmkabfemwnlv+8GOIFHbkomniZae' +
        'frtlm426FOJFHbjnlnjaZecnslo/54FOJFHcjnkmkaZecmsjiu8+FOJFHbinlmjZZdbmumkw6+FPJGGbhplmmbZeZjuokv4+FPKFGcimjlmbZdantkmz45FPKFGbinjllbadaovll771GPKF' +
        'GcinjllaYebmskmx06GPJFGcjojlkYYebltnnu1+GPJFGcjnkmlYYecmslquw5GPKFGcgnjllaYecluoqwy3GPKFGbfnkkkabfbkrokrw6FPJFHbelikkabgcotmmv19FPJEHbeljljZdeak' +
        'qmmw2+GOJEHbfljkiZbeainlmv1/GPJEHbgmjkjYaeaipnpuy6GPKEHbgnkkjYaeakspovy7GPKEHbgmjkjXZeajqlity/FPKFHafnjkjYZhbioljqu1FPJGGagnjjjYYgbionjq16FPJFHa' +
        'gmjkjZYgbiomipu3GPJFGafmjjiYZfagmmjqv0GPJEHafmjjhWYeaemkiqu1HPJDHbgmjjiVYcbgokisw5HQKDHbgniiiVZbbhokjsx5HPKEHagnjjiVZcbgpnkux5HQKDHbgmjkiVYbaflk' +
        'jtv1HQKEHbgmijiVYdagmniqv4HQJEHbgmjjjXYdbhkjhqv3GPJEHbgmikkXYebfjkgqv3FPJFHbhmiklaWgdhjkgotxFPJFHbhlhjmaXecjlkiuz0GPJFHchmiklbZgbionkt1/FPJFHbfl' +
        'ijlbZdZiokiqx2FQJFHbelijldcgajrrnv19FQJFHaeliikcagaioov70+FPJFHaflijlbbgakqpqwx3GPJFHafmjjkacfZipplux6GQJEHafliikacfYlxqlz7/GQJFHaeljjkachbmvtux' +
        'v6FQJFHadljikbekbmvqorv3EPHHJZbkmmrjenlqwrmlt2CPHJOZcs2t7rhntuvnrp5/BQJKOizsqv8wowup9t2959EPGPFgiswxutZsprsuwz18',
        'Aes35BIKxYga4xJrVzh35MAgyATv0SyIn7Cgt7UzCQwBAj0DUi2X0Jt+Ifx9UAYi0HAk1DVi2X0LxDMi2FhGVi0IAi0BSeyTwIs+GcyFe7KWqBAizBSeyTwHp8Gc1Hf8MXqAAizEUg1WzLsB' +
        'Mi8OiBWgyJAj0GWi5a5QxISoBUqOhq/WAj1IXk7e8T1NYwIZxUmvFgAj1IWk7e7T2NZxLbwRktGlAj1IUj7e7T2MYvIZwOgqCeAj1GSj6d6S1LXuFXtKcp+XAj1FQi4c4QzIUrBTqFWn7SAj' +
        '1FQi5b3QzITrASpEXr8PAj1FQi5b4QyIUrARoFYp8RAk2ISi7d8U1LYwFVuPhtEbAk3JUk+g+Y4Qe1Ja3VnzKjAk3ISk9g9W3ObzGX2RkxKkAk2FOi6c4RzHSq7OvGUn/ZAk1DLh6b2OwEOl' +
        '1Jt+Mi+OAk1DLi6b1MvEOkzIs+Le6NAk2ELi6b1MwEPlzJsALc2TAk2ELi6b0KuDNkyGo/KatUAk1ENh5a1LtDPlzGi9JXrRAk2GPi6d4PwIUp5NrCQh7SAl2HRk8f6RzLXs9RwHUjFaAl3H' +
        'Qk9f5RzLXr8RvFTkATAk2FOi7c2OxISn3NsBQi7KAk2ENh6b1NwGQm2Lo8Oj5FAk2GPi7c3PxITp8QqATn8HAk2ISj8e7T0LXvBTuJapARAk1JTk8f9V2NaxEVxKarEWAj1IRk6e7U1LXvAU' +
        'xHUoBUAj0FPi3a3PwEQo4OsBNh4MAj1FPi3a3PwFRo5OsEQk7LAk2IRl9f7U2NZxEVxNerAMAk3KTnBj/Y5Sd3Kc3TjvETAl3LUoCkBZ7Ug4Of6VmzIWAl4NVqGnEdAan+WlAdx/VQAm5OWr' +
        'HoGfBco+XnCg0CarAm6OWsHpHgCcp/XoBhzDcxAm6OWtIqHhDbo/Xo/fxCcyAl6MUrGoDd/Vj7Rk6Xn8ThAl5KSpDlAZ7Rf2Kf0PdyKUAl5JSpEmAZ7Rf1Ke0QdyLXAl5JSoEm/Y6Qe1KeyO' +
        'dxGQAl5KTpFmAZ7Sg4Nf0RhzJUAl6LTqGnBa9Wj7Rj5Ul4QdAl5MTpFnCa+Yk8Sl7Wo5QeAl5LTpEnCZ9Yl7Sm9Ws9SiAk4KSoCmAX7Xk5Oj7Tp7SkAk3JRm/j+V5Tg2Ld2PkzKjAj2IRl8h' +
        '9U3Rf1Ka0PivFhAj2JSk7h/V4Sf1LZzOitHiAk2KUl8jAX6Uh3Oc2Qm0OfAk3KUl9jBY6Uh3Od3Sp5NdAk2JUl8iAX5Rf3Mb1Sm2KcAk2ITk7h+W3Oc2JXzQixDaAj1HTj5e8T1MZ0GTuHcr' +
        'ASAjzGTi4c7SzLWyGQpEZn9PAiyGTh4c6QzLVtIPnFZj5JAiwFSg5b2O1JSa/OkBSYxIAixGJd7Ji7qLVbzHh4NShsAetISbY+huphPfsHktWUYy',
        'jAxuAWtdPrhJoiOjiMfhHcgHcfGcgFefHjhKlhMmiOkiMefGdfGjgMrhIvgFugFtgGsgGnePifIheHkfMogNogMjgMefGcdHieLogMkhNdgGbgHWdOTcMUdNTfMXhNdkGflFglJglJdkHbkH' +
        'biJbgIegGegGefGbfIYeKaeJbeGceGcdHYcMTUNQPNXAUpAZ',
        'kAVoHWrMXtQYuUauXatZbtbctccsddsfesgergergfqhfphfohgnhgmhglhgjhgihghhgghffhfehfdhfcgfcgfcgfbgfcgfcgfcgfcgfcgfcgfcgfcgfdgfegffgfggghggjggkggkhglhg' +
        'lhglhgmhgmhgmhgmigmhglhgkhgjhghhgghgeggdggdggdggdggeggfgghggjgglggnggphgrhgtgguhgvggvggvggvggugguggtggtggtggtggthgtggsggsggrggpggoggngglfgkfgjfg' +
        'ifgifghfghfghfgifgifgjfgkghlghmghnghoghpggpghpghoggoggmgglggjghighgggfggeggdfgcfgcfgdffdfffffhffjfflggmggnggoggohgnhgmhgkhgigggggeggdggcggcggcgg' +
        'bggaggZfgYfgWegVegUegTegTdfUegUegUegUegUfgUfgTfgTggUggUghWhhXhhZihbihcihdjhejiejiejifjifjifkigkigkigkigkigkigkifkiekidkidkicjicjibjibihbihbihbih' +
        'bhhahhahhahgbhgbggcggdggeggeggeggeggeggeggeggeggdggdggcggbgfbffaffZffZffYffZffZffZefaffaffbefbefbfgcfgcfgcfgcfgcfgcfgcegcefbefadfZdfYceXceWbdUad' +
        'TZcRYbRXaQVZQUYRSXSQWUOVXMUbJUfGUkCTpAS',
      ),
      register(525.6,
        'DDh0/nrv673DDj1/jot858DDh1/hmt749ECh0/imu537FCk17iju344FCny8hjx166FCkx8jkx143FCkw6kkw085ECiu3mlyw/4ECgu2kkxv/3FCgu2lkww/5FChtujjvt/4FCjsulhuw/0F' +
        'Cjruliuu/3FCgqtjgps/3FCgorjhqr81FChorjgns/yFChorrjpx/yFCjqszkrv/zFCkqrltut8yFCoqpgpur/zFCspmcn1r51FCvojWdwo96FCsniUaqn79FCvmiTZnm6/FCrmiTapn38FC' +
        '3njTbmo07FC1niTckq09GC0niSahq06GCvniSZhq37GBpniTZiq35GBzniTZjq77GBrnjValr79GBvnjUZkr3+GBqniTZkr0+GBrnhRYkr06GBimgPXir2zGBglfOVir5wGBflfOUjq4uHBf' +
        'lfPUip/vHBhlgQVjo+xHBhmfPWkr7xHBlogOWhs4yHBkngPXis40HBmnhRZks25HBoniRZjr2/HBmnhRZjrz7HBmohQXhr32HBjohQWhq41HBkohPViq7yHBiogPVir/xHBhnhPVjq8wIBgn' +
        'hQUjq/zIBgnhQUkr+xHBfngPUkr/wIBgngOUlr+wHBgogOUls/wHBfnfNUks6uHBenfNUks6uIBfpfNUls9wIBgpgOVlr/xHBpqiRbsuz2GBo25dppz//ECWuoUmcwd4',
        'A91z/cmy+/VA7zyGWaozvKA4vuJQPcWi2A3ssLOLWQcuA5uyRROYTjyA8w4WYVeYx/A9w5XbWga2DA+u6ZbWeb2BA+t8cYUaa1BA9r8cXRXYv+A9q9cXPUVt6A9oAeaOSRo4A9oCfaMOOk1A' +
        '9nBeYKJMjzA8mAdUHDKhwA8lAdTGAJmwA8kBeUFAJrxA8iCfWEBLwxA8iCheEDNxxA8gDimJGQwzA8gFinVJSw0A8eGjpePVv1A9hIkqicZx6A9JJlrjhe0/A9KJlrkkg2FA9LJkqklg3DA9' +
        'HIkpkmf2DA9/Ijpknf2DA9AIkqlnf3FA9CIkrlnf3HA9FJksmog4MA9KJltmoh6KA9PKlunpi7GA9QJltmoi7FA9MJlsmnh4HA9GKlrmng4OA9FMlrooj7TA+IOmtoomJVA+KOnvonnPWA+M' +
        'OnvommPXA+MOnvnlkGWA9KNmtnmkAUA9GMlsooj7TA9FMktook5UA9HLluool6WA9JJkvnnm7VA9KJkvnnn7TA9KLlvnno8VA+MMlwnnp/WA+NNmwonpCWA+OOmwonpEXA+PPmxompDYA+PP' +
        'mxokpEXA9OQmxojoHWA9MQmxoinMWA9LQmwoinPWA9JQmwnioRVA9IRnwojpTWA9ISnwokqVXA9IRmwojoUXA8HOlunikkWA7FKhqmhcuxA7IGfmmwVq1A8a7kKF7MYM',
        '3qN3mJ3jF3iJ3hN3gJ1fFveEpcGlcIkbIicKecNdbMdZMeXNcXMbYLdZNfaMgbMhcKhdLfeNedOedNheLkeJkfJigLfgNdgOcgNdgOfhNkhKmkJjkMejQckOdjPilMnnInnIjmLhlNimMhmN' +
        'emPfnPgnOenQbnObnOcmPenQgoPhpOiqNjqNlqLnmKnILbAW',
        '/me/md/ld/ld/kd/kd/jc/jc/jc/id/id/id/hd/he/he/he/ge/ge9ge8ge6ge5ge3fe2fe1fezfeyeexeeveeuedsedrddpddoddmddmddlddlddlddlddkddkddjddiddiddhddgddfdd' +
        'eddeddddedcedcddcddcddbddbddbddbddadeaddaddaddadcadcadbadbadbadbbebbecbedbedbeebefcefcefcefcegcegcegcegdehdeideideideidfiefhefgefgeffeffegfegeeg' +
        'eegeegeegeegfegfeggeggeghegiegjegjfgkfgkfgkfgkfgkfgkfgjfgjggiggigghgggggfggfggeggeggdggdggcggcggcggcggcggdggdggdggeggfggfgghggihhjhhkhhlhhmiimii' +
        'miimijlijkijjijiijhijgijfijeijdijcijcijcijcijcijdijejjfjihjjijjkjjlkjmkjnkjokjoljoljnlimlilkikkijkiikhhkhhkhhkhhkhhkhikhikiikiikihkihkigkifkifki' +
        'ekiekiekjfkjfkjgkjgkjgkjgkjgljfljfkjekjdkjckjckjbkjbkjbkjbkjbkjbkjckjckjckjdkjdljeljelkflkflkflkglkglkhlkhmlhmlimlimlimlimlimlimljnljmljmkkmkkmk' +
        'lmklljmkjmjjniingioeiochnZhlWgjSfgMfcFf',
      ),
      register(728.6,
        'AQ0kzx+/AMqfly5/BIvhnz//BHvsr3+/BHsy3///BIxxy///BJwx1///BIzry/9/BI3nv///CFno06//CEkl2///CEmiz///CEli0///CEids///DDjaq74/DDkan41/DDkam20/DDlbm1y/' +
        'DDmdl0t/CEpfj3n/CEnekzt/CEkbrz//DEmbks1/DDlikxs/ECjmjru/CElim1x/CEnbn1//CEndhzs/CEkilzt+DDikn3z/ECimmy2/CEjhp71/CEkbn74/CEjck0s+CEjllzv6EChnnwx/' +
        'DDimp23/CEldn70/CFjdk1x/CEnbfyl3FCjphor5HBhphmi+DDkko2x/CFmem4z/CEkdjxw/CElil0n3FChripj/HBhqlso/DDksq76/BGtjt///CFljp09/CEganyx/IBiqruu/IBeys72/' +
        'DDlpp///BHwbo1//BGsemy8/CFnep02/CFmfm1w/DEkll2q/DDjpkss/DDjolvw/BHmtp/3+ANssu50/',
        'AmawfmfNArevgphRAsnwivmOAtxvjyrBArwrjxmwAqynclfeAr0qaqgVAs2se0ofAu3pdyopAu2fewj1Au2YasgwAu2XWqcpAu2WSuVmAv4XRkPxAw7aUoQAAx7cWqSCAx8eYrWCAx7fZrZ/' +
        'Aw4hZoYuAv1jZgVhAv3jdpXjAw8hiwbKAv5hfxZKAtxdO9RZAqtUE5CHAryaM8KOAv6fcqdLAu1gccejArvYPISWAorL92ELAnqH5v8/ApwREyKDAt3XUlg3As2YXqk4AoqP6vNEAlk9uib7' +
        'AlmCrkn2ArzYbmgyAt2aanfgAqudalfeAmidummqAkg+thmmAmnLvkpBAr0XcqgpAs1ZYpZXAqtaURVTAlfnhVaTAkg0mZgcAlk7temxApvbfnhDArzUamY/Ap0RSeXoAkfTRLXnAplL4GWe' +
        'AkkbrrdVAoxehsfNAr2dfsbKAr1caqZIArybUqPCAopK3pB+Ami7nYRDAjf1iXTBAhg3hVTzAbjMfZks',
        'kAGnCEmKEhPFbRHXOIbKHjLEtLF2SKvYHrbEpeEthFvkGtlFtmFrmEjoEbpHkoG6gOxiLQpRNtGPoRuhGliFTlNNmINmFQiPufHpeHNhPNiGNhMpdL8WOicONhQNZSNgRxcM7XPNgVNaSNYN' +
        'NYMpTO8SIlYVNPiNAgNIczMN8LOvOLVVSNbQNSNNHONAONAL',
        'sCYtFZuIZvKZvNawOavQavSbvTbuUbsVbrVcpWcoWcmWclXcjXbiXbhWbgWbgWbgVbgVaiUajUalUanUapUasUbuUbwUbzUb1Vb4Wc8Wd+Xe+Ye+Zf8af6bg4cg2dg1eg0eg0fgzfgyffygg' +
        'xgfxhgyhg0ig1jg2jh3kh3kh3kh2lh2lh2lh1lh1lh1mh1mh1mh1mh1mh0mh0mhymhxnhunhrnhoohmogkogkogkogmogongsngxmg3lg9kh/jh/jh/ih/jh5khylhpmhhnhYohRohLpiHqi' +
        'GqiHqiKphQohYnhhmgqlgxkg1jg2jg1jgyjgtkgpkgklfglfblgWlgRmgNmgJmhGmhEmhDmhEmhGmhKlhQkgYkghjgqifxif2hg4hg5hg2hgxhgqighigXjgOjgFjhAjhAjiAjiAjiAjiAih' +
        'FihPigahglhfxgf6ef/ef/df/dg/dg+dg1egqfgcggPhgChhAghAgiAfjAfjAejAfiAgiBghMghYggkgfvff5ef/dg/dg/dg/dg7egwfgjggVhhHhhAhhAgiAfiAejAdjAdjAdjAdjAdiAdh' +
        'AcgIcfVbeiadxZd/Zd/Ye/Ze/Zf/ag/bg+cgtdgadhGdhAciAbiAahAZhAYhAXhAWgAVgATgAUfJVedVduVd7Wd/Vd/Vd/Vd/Ve/Ve/Ve7We3XfxYfrZfkafdafWbfQbgKbgFbgAbgAbgAag' +
        'AZgAYgAWgAUgASgAQfAOfALeAJdAHdAEcABbAAa',
      ),
    ],
    [ // e
      register(264.4,
        'ATabmhgmefZXabbjlwuvvvAKWclmnromqmnsrsz55222BJUYkponcaihjtwziovvvvBIUYlvvpaXegmnq1ikqqqqBIUYm0wobYecjoquhoqpppBIUYmuqlYVcaenvohknmmmBITYlrokXVca' +
        'fpwmektsssBITYhlkhWUcbkqtrhmtsssBHTXfhgfXWgnjnojit6555CGTYceecVXfacjjcjvsrrrBGVceffdWbgcfmnnsuooooCFZjebbcWhZXekkhnjsuuuCFYhebbbWgYXfqjfnotuuuBG' +
        'WfddcaVfZWcmjeourrrrBGVdbaccVaZZenhentmmmmCGUbZZcdVZXZelihnsnnnnCGVbZZbbVYVYgkfhospqqqCFYdbZaaUYVZggdhpqrsssCFYdbZZZTZVYghbfprqrrrBHWaZZaaSXVXdg' +
        'dgptnoooBHVYYYbbSVUVZgccksnnnnBHTXXYacSUUVZgdekpmnnnBHTXWXacTUUUZheeimllllBHUXWXZcTTUTYffdinqpppBHUXWXZbSTVTYhhfioooooCGUZXYacSTUTZiebhqrrrrCHUZ' +
        'YYbdSTTTZhdcjqnnnnBHUZXYbdSTTTYhedkqooooCHTYXXacSTTSYgdagmmmmmCHTYXXZbSTTTYhfcfmppppCHTYXXZbTTTUZgecglkkkkCHTYWXYaSTUUZheagnnmmmBHTXWWYZSTVUYgea' +
        'ilmmmmBHTXWWXZSSTTXfhcfkmmmmCHSYWWYaSTTUZhdbhlkkkkCHSZXXYZQTSTZgdcgnqqqqBHSZXXZaSTSUagedhkjkkkCHSYXXYZRTSSYgbbfkklllCHSYXXYZRSRSYfbbflnnnnCHSYXW' +
        'YZRTSTZfbdhllmmmCHSZYXZZRTRTagbdhmmnnnBHTaZYYYQWTVbfdgjnrrrrBHVcbYYWPZVahgcjqoppppBIUaaZaXPXUWcidglpqrrrBISXXXXYUUTVbidchjmnnnBJRVVVVUQRTSYfcbhk' +
        'ppppBJRWWVVVRRSUZfdagjmmmmBIRYWVVWQSQTZgbcgiklllBJSYXWWWRTRTbibbhkklllBJSXWVWWSTRUagdagjklllBJSWWVVVQTTVbhcYgillllBJSXWVVWRSQVbfcagillllBJSYWVWW' +
        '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' +
        'VbmXblZakcZjfYiiXimWgqUftSdvQaxOYvKVuGS',
      ),
      register(536.0,
        'Adgelltv044AQZacdlpottAPZegjlqorrAOYcegkoknnAOabeelnkooAOacfelolppAPaadfnrnrrAPaYchpwrvvAOZWZfnupttAOZVYbjlkppAOYUXaijinnAOYUXbijinnAOYUXcilkppA' +
        'OXVYbgomrrANXXdghnjooANXacfiihmmAOXacgjgejjAOXaelligllAOXZekkigllAOXbdfiigllAOWacfgjgmmANWXZZeifkkANWWXYdifkkANWWYYekgllANWWYYfhfkkAOWXZYfifkkAO' +
        'WWZYgigllAOXWZZhjhnnAOXXZZfljooAOWWaZfmkppAOWVYXejjooAOWTVUchinnAOWRUSZhjppAOWRUSaikppAOWQTSaijooAOWQTSZhkppBOVPSRZgjppBOVPSRYfjppBOVOSRXgkppBOV' +
        'PSRXhmrrBOVPSRWfkppBOVPSRWflqqBOVPSRWfkqqBOVPSRWelqqBPVPSRWelrrBPVPSRWdjppBPVPSRXejppBPVPSRXdiooBPVPSSWdkqqBPVOSSVflrrBPUNRRWchnnBPVORRWdiooBOUN' +
        'QPWciooBOUNQOWbhnnBPUNQOVbiooBPVORPUdiooBPVORRUdhnnBPUPRRTchnnBOUORPTbhnnBOUORNUbgmmBOVRTPWdfllAOVYfcipsyyARbfklt9288Aglonkp3uyy',
        'AD9B7y9DHSBAEyF8v6BFR+AEuN2p3+DRDAEqbqhy3+NIAErdmfx3APOAErdlgy3CQXAFqclh04ESjAFnckh25DTnAGkdkg14CTpAGiflfz3DUsAHigmfz3DVuAHihmg02DVwAHjgmh23EWyA' +
        'Hkeni47IY3AHmdsk58Ja5AHnl2s89Ja4AHmo5x99Ja3AHlo5x++Jb3AHln4y+9Jb4AHmp71A+Ja4AHlq61/9GW1AGls61A8ESzAGks51/6BOxAFjq50/4/MuAFjq50+3/KsAFjq60+3/LtAF' +
        'jq61/4ANuAFkr62/4ANvAFkr73A4/NvAFkq63B4/NvAFks62C4+MwAElt62C5+KyAEnu73D6+JzAEnu73E6/KxAEnv74F8ALuAEnw85H+CMwAFnx86I/DM+AFox86JAEMMAFox97LCFNRAFo' +
        'x+7MDGOSAFpw97MDHNRAFpx+8MDHNPAFpx+8NEHNPAFpx/9OEHMPAFpy/+PFINQAFpy/+QGINQAFpy/+QGINRAFpy/9PFHLPAFqy/9PGHJPAFry+9PHJJQAFry99RJLLRAEry88QIKJPAEpy' +
        '66NFIFLAEpz56NFJFLAFq189QIMISAGr2ABVNPMhAGs2CDVPQNpAGs2CDVOQMrAGr1BBUNPLnAFq1AATMPMoAFo0//SJNKxAEmv56MDIH5A/kumn05Bw5A4h9bYhAJzy',
        'UAIcAGeIEbJEVFEVIEaLEeQEdPEaSEaVEcXEgZEmbGmcGeaEZaEZcEbcEedEhdEgcEgcEecEbbEZcEadEceEgfEgfEedEffEhhEihEihEhiEhiEhjEijFkkHljHkjHkjHljHkkGikFikFkjG' +
        'mkImkIjjHikGehFaiEdkEjnHnnKonKmlJjjHkjIphKyAJtAR',
        'UAbWDcYGcaIccKcdMceOcePcePceQcdQccQcbRcaRcYRcXQcWQcUQcUQcUQcVRcWRcXScZTcaTcbUccUddUdeVdeVdeWddWddWecWecXebXeaXeaYfaYfaZfaZfaafaafbafcbfcbfdcffcf' +
        'gcfidfjdfldfmefneeneeneemeekeeiedgddeddcddbddZddZddZddZedZedZedZedaedaedbedcedcfddfcefdffdgfdgfdhfdhfdgeegeegeegeegefgefgeffeffeffefeefdefcefbef' +
        'befaefZefZefZefZefZffZfeafeafebffcgecgedgeegefgefgeggeggeggeggefgefgffgfeggeggfghfghfgighighjhhjhhkhhkihkiikiiliiliiliiliiliiliilhilhilhimhimhim' +
        'himhimhimhinhjnhjnhjnijnijnjjnjjnkjnkjnljnljnljnljnljnljnkjnkjnkjnkjnkjnkjnkjnkjnkjnkjnkjnkjnkjnkjnjjnjjnjjnijnijnijnijnijnijnjjnjjnkjnkknlknmkn' +
        'mknmknnknmknmkolkokjokjpjjpjjpjjpjjpijphjphjpgjqeiqdircirbiraisbjsbjscjsdkrekrglrilqjlqklqllqmlpnlpolpolpolpolpolpnlqnlqmkqlkqkkqkkqjjqjjpjjpkjo' +
        'kinlimmhlogkpejrdhubgwYeyWdySdyOcwIcuAb',
      ),
      register(721.6,
        'APedpv34APadm212AOafp588AMYfp+55AMWjr744AMVgq/78AMUfp8zzAMUhr/12ALUiq/11ALUku/45AKUmw///BKTiw/9+BKTjw/88BKTiw/78BKSiy/34BJSix/78BIRhr/+/BJShx/+/' +
        'BJShz/88BJRiy/77BJSj2/+/BJRk1/78BIRhy/++BIRh0/66BIRgu/9+BIQgs/++BIQft///BHQdp///BIQeo69+BIQeo8//BIQeq9//BHQdo+//BIQdo79+BHQco/88BIQeo701BHPes/89' +
        'BIPdr/9+BHPev/78BHPet///BHPdx/77BHPct/45BHPZo+67BGPZo833BGPZp966BHPap999BGOZp8//BHPaq345BHPbr+56BGOYn177CGOXn3//CFOWm1+/BGOXm2//BHOWkx9+BHPVhr23' +
        'BHPWiv9+BHPWiw88BHPWiw55BHPWix56BHPWiw67BHPXkz67BHQZm066BJTfr678AOZmu/z0ANan2zvw',
        'AAZwj/qyAGZwoA1yAIWzsGB4AKL2xMHLAKE64OIJAJA+8LH0AI/A+DG3AJADBDJ/AKBHEINEALCJCDL+AMEQEYM7AMETIbQwAMEUIYOqAMFXHKPuAOIdHFN5APJfQRQAAQJfVZUzAOGcUTNr' +
        'AMGaPMKqAMGaOKKrALGbTCFxAMHdHBIuAMIdVCNoAMJdVHRlAMKdWTSoAMKeXXUoANLkdfZqANLmeicnAMJhZecgALIeVebdALIgYggfALJiahihALJiajigALJibmkgAKJhapmhAKJgYsrh' +
        'AKKfXt1eAKJfXu8eAKJfXt5eAKJfby6fAKIdbqzdAJHaYgiYAJHaZeiWAIGZXbhQAHFXTVeMAHFWQSdKAGEWRUfCAGEWTVbAAGEVUUYGAGEVWXbKAHEVZaiKAGDVZZiIAFDWbZkDAFCXbZj5' +
        'AEASWUa8AC+PSOS+AC9NQLP6AC9NQLP9AC9NRMQBAC+OTPTAAC9QVSW/AB8SVUayA/5USQatA84PN4cf',
        'SALSGKSMKSSKPWKKXIJWGJXGKZIRZKYbIZdHZcHbcGgdEpcEtcEmdEheEheEfeFeeFdfGegFdgGegFlgEohEjiEghFihEjhEihEhgEdgGegGfgFffFfgFhgEjgEkhEjiEjiEghFeiGchHchH' +
        'hjEmkEnnEimEgnFiqEkpEjoEioEjoEkpEknEklEhcFcDHYAK',
        'SDcSGcSIcSKcSMcSOcSQcSRcSTcSUcSVcSWcSWcRXcQYcQYcOZcNZcMZcLZcJacIacHacGacGacFacFacGacGacHbcIbcJbcKbcMbcNbcPccRcdScdUcdWddXddYddZddZddZedZedZedZdd' +
        'ZddZddaddadebeeceedeeeeegeeieekeemeeoefrefsdftdftdfsefqefoefmefkefjefiffhefhefhffhffhffhffgffgffffffffeffeffeffeffdffdgfdgfdgfdgfdgfegfegfdgfdgf' +
        'dgfdgfdgfdgfegfggfhgfjgglggnggoggoggohgnhgmhgkhgjhghhgghgghgghgghgghghhgihgjggjhgkhgjhgjhgihgihgihgihgihgigghgggggfggeggdggdggdggdggdggeggeggegg' +
        'eggfggfggfggfggeggeggeggfgggggggghgghgghghighighjghjghjghjhhjhijhijhijhijhijhijhiihiihiihiihihhighifhifhhehiehiehidhidhichhbhhbhhbhhchhdhhehighi' +
        'hiijiikijljjmjjnjjnkjnkjnkjmkjkkjjkjikjhkigkigligligligmihmiimiimijmijmijmikmikmijlijlijliiliilhilhilhilhilhimhjmijmijmiklikliklhklhklhkkhkkhkjh' +
        'jigjhgiggifghdfgbffZfdWebTeaPdYLdYGcYAb',
      ),
    ],
    [ // i
      register(264.4,
        'AcgqzsnjoTTSdiTYhengfnAWypx244wwwyv12r201///AWnqvoookfmedmjdu0vv1/AUlqrmlmidgXajjgrsst3/AUjormklhdgXakigwutsy/AVjmslklhckZZihfzrou05AVkmtmkmicla' +
        'aihjuwsu0+AVkmsllmjejZaiih23qs8/AVjltmllielZajjhyzrx9/AVjmullljfkZaklptxsw//AVinsllmjegWakmkosqv5/AVjoslmmjedVbnmjousw3/AVjqrmnmjcaUdoohnwry9/AV' +
        'lqsmnmjcZUeorhnzsy/4AVkqtnomicZTeotioyry/0AVlqrnonicYTfpqfnzsz/zAVlqronniaXTftsckwry+1AVjpqnnoiYXTgxlZhur396AVjqplmojXXThxjYhvtz62AVjqoknpiUXUjs' +
        'hYjv6767AVjqoknohVXUjtgXixw/3+AVkroknphVWUjsgXhvx359AVkqokoqeTXWnmeYlxvz5/AVlqokoqeTXXlnfZl0u3//AVkqnkopdTWXkmeYkx0338AVkpnknoeSWWlqfXi0y318AVkp' +
        'mjmoeSWVindWhxw329AVkpnkoocSWXjneXixu4+7AVlpnloocTWXkoeXj14126AVkpnkoncTWXknfXjw2313AVlpnlooaTUXlldXjt4y23AVmoolpoaTUYkmeYkr/370AVlonlpnZTUXkmdY' +
        'kq9y42AVmonlpoaTUYjmeYis1z17AVlonkppaSUaklcXjuy03/AVlnnkpnZSUZilcXiuxy56AVlonkqoZSUbgjaWkrtv4/AVlonmtoXTUcghaZmntv69AWnoomtnWUVefhZapkrt/3AWpnom' +
        'umWUVffgZbpkqt/0AWomonwnWUWdehaallqv/0AWmlonumXTWbeibZjqnv/wAWllnoumWTVcehaajqmu/tAWllmoulWTXbchbahomw/sAWlmnpulUUWddgZbkonu/qAXmmnpvkUUWddgZcln' +
        'py/tAXmmnqvlVVWedgadnoow/rAWlmnounWTVeehabkpks/sAWkmmlsmYRUdciaXilip0tAVillkpmYQVcdhaVjnkpwxAVillkpmYQUdeiaWlqlqyxAWiqmnqoXTRekhZcos0z35AXluonpm' +
        'ZYWhtkahvq/+2+AYkvpmqoaYXjtmbkxt//4/AYltpnrobYWhqnfjvt/767AWlpolqpbTTfmogbo00350AVjlljnnaOUbikfXk0rw2wAUmlljmobNSZileWixxx2xAUmlljmnaOTbjmgXkzs0' +
        '7wAUjnljmmZSTdlngapz1//5AVhupkpkZZVfrslpzs////AWkrskpkfnfmwtoy+2////AYkq65yvl93x62p362////ARli3p0vesigzpsipj4+yv',
        'AKKIXH9IRd0vKKi8kCOMw6AJEIiNlGdrYpyHewEtFPigAIFK1RoIivXpzJgxFrBTfdAIFM3TpKlzZr3Nl2VwGYncAHFM1SoJkyXq2Mj1TvFXmtAGHM0SoIjyXr2Lk2UtGYnwAGIM2UqLm1cw' +
        '8Rq9jzPgy2AGIN2UsNn2gz/UtAm5Tp5/AGHL1TrLm2fx8Sr9e3Om2EAGFK0RpJk1bs3Nm6czKerBAHDJ1RoJl3Yp0MnCYvIamFAHBJ1QnJl4WmyMoCVtDTjBAH+J0PmIl5UjwNpCRr9MeyAG' +
        '9J0OmHl4TguMpCPp6JZuAG8I1OmHl4SfuMrCPr5ISsAG8H2NmHl4RdtLuBOq3FKpAG7F1LlFl3QbqJw+Khx+EjAG8F0KjDl3OaoLw8Hdv69eAG8I0LiFp4OboQw8Ifw75cAG9MzNjHs5PcrU' +
        'x+Kk234dAG9N0OkIt6QdtXz/Ml5o3cAG9OzNkJu5QcuZz9Lp8k0ZAG8PzNkKu4PbyZz8LvCexVAG9QzNkKu4Ob0Zx7KtDdwbAG9RzNkLv4Ob0Zy7KrChxYAG9QyNjKu4OayXx7Ko/ixXAG9Q' +
        'yNjKu4ObyVx8Lp+gyaAG+RyNkMu4Pc1Yy9Mv+h0eAG9RyNjMu3Ob1Zy8Lz7j1cAG9QyNjMt2NZ0Zy7Jy3k0YAG8QxMjLt0MY0Yx6HvGkxUAG8PxMjKszLXzXw4HtNlxUAG9OxLjKsyKXyWv3' +
        'GrjlyUAG+OxKiJrxJWyUt1Er5ftTAG+OwJhJrxJWzUs0Ds9aoPAG+OxJhKrxJW1VszEs+ZnPAG/PxJjNsyKY4Xt0GwBaoOAG/RyKlQtyKb6Zw2KyEbrgAGASzMnStzKd9bx4OzFbptAGATzN' +
        'pTtzKf9cy5R1GbnuAGBSzLpSsyKf8ax5P0BZlqAGBSyJrRsxKe5Yv4Ox+VcmAHBRyItSsxKf5Yw5Pv+UVkAHBSzIvUtxKh6Zx7Sx/VHiAHBS0KwWtyKi8by8U2AWHiAHBS0KwWsyJi8cy7U4' +
        'BWFgAHBSzJuVsxIh8cx6T2AUAgAGAQxHpRrvGc4Xt1Os8RehAGBOwGkNptFY0QoyKm6PfkAGCNxGjNpuGX1Qq1Ko+Tm1AGCNyJlOrxIY4Wu4MuEZu7AH/M1MoQt0IZ5dy5NwGe89AI/N5TsT' +
        'x7Me7k4AVxDsPAAJAQ7WvW2BRkBq+Hg6eAcaAH/P4SrTz6Me8n9BW9yAdWAE/NxKgLrxFSwRryBf5Ss/AECPvLgLozESxOo0Ag+So9AGIV0RoTyASfCg7Ra0uyPrAHJY3VsY3EXlIoDVg/t5' +
        'XsAHBW2TpUzAViEmCQfy17coAG5N0PlJm0/RqKgRQfXxJiAI3D3QlHgw/RqHcrHetnDkAJ2A7QiLmyCZoKsvNg/jDeAAyHPoblx4svJbzqnQVMXU',
        'SAeRHPQbLOaGLYGIXEIXEIXELYFOZFSbEZcFffHihFkiEljEijGehIbfGbfGcfHfgJfhJegIdgHbfGafGcfHefIgfIigGjgGigHggIefJdfJgfJlhGpjEpkEmjEihGihGkhFnjEpkEnkEgjK' +
        'XfHTbGYbKqfN3mG3nFulKXgOIXMIVKIUNUUSwaN3hK3PM3AV',
        'MENQJPVOQTRRSUSRWSQYTQZTQaUPbUPcUOcVOcWNcWNbWMbXLbXKbWJbWIbWHbWHbWGaWGaWGaWGaWHaWHaWIbVJbVJbVKbVLbVMbVNbVNbWObWPcWQcWRcXSdXTdYVdYXdZYeZaeZcfZdfa' +
        'fgaggaggbhhbihbihbjhcjickickickiclickickickidjidiidhiegiefheehfdhfchfcgfbggbggbggbggbggbggbggcggcggdggdggeggeggfggfggfhgehgehgehfegfegfdgfdggdgg' +
        'cggcggcghbghaghagiagiagiagiagibgibgicgicgidghdghdghegheghfghgghgghhghhghighighighighihhihhighighhghhghhghgghfghfghegheghegiegidgidgidgjegjegjfgi' +
        'ggihgiigijhikhhmhhnhhoihoihpigpigpjgpjgojgojgnigmigkigkigjigihgihhihhihgihgihhjhhjhhkhhlihlihmihnihojgojgpjgpjgpjgojgojgnjgljgkigiihgihdhibhiZgj' +
        'XgjVfjUfkTelTelTdlUdlWdlYdlcekgfjlfiqghvhgzif3je6kd7kc9lb8la7la6la2kazkaujbpjbjicdhdXgfSfgNeiJdiFcjDbkBblAamAZmAZmAZmBYmDYlGYlKZjOZiVagbafjbcqca' +
        'wdZ1dY6dX9dV/dU/cT/bS/ZR/YR/VQ/SQ8OQ2IP',
      ),
      register(533.2,
        'AypmbaufmmoAVomvmrwr//ASlnkfxvy99ASijhepji05ASirYUhfdv6ASkvaVhgcs1ASnlhaqieuzASjgebrkm6/ASjggctms+/ATiegizry//AUjcgfvru8/ATkbfevsx//AUkbfeyy7//A' +
        'Ujafeyz4//ATkage2y1//AUkbgf2u0//ATkcef0tz//AUlbffzu0//AUjbff4vw//AUkbff0vx//AUkbffzty//ATjdeexrw//ATkcefyuy//ATjbdextx//ATkaedwrv//ATkaddvsv//AT' +
        'lZddwut//ASkZddvvs//ASjaccxwu//ASjaccvvt//ASjadcvut//ASiadctqq//ASiaecvrr//ASiaecuts//ASibebtpr//ASicebrop//ATicfbqoq//ASjhiapos/7ATifibpps/7ASh' +
        'jhamll76AThkiconm65AThjhanpm54AShieZmok75ATimgbnqk65ASioibnpl74ATiohboqm76ATjlibosn+6ATiqjbnrm/7ASioibnnl/6AShsodmpk/+AShlmcmpk/8AShjiakmi8/AShk' +
        'kcmml/9ASgikckmj/8ASfgicjmj/8ASfbebinj/7ASfZdbipj/8AReYdcirj/8AReYdcirj/7AReYedirj/7ARfekfjtk/9ASfYhkr9x//ARqjys78y//ASpZpk2y17/',
        'APJ1Xm4/XT5AQH4Se2LXivARDEOXyIadrASELWhxJYfyASHVdmvKXZtARGQbmtKYa0ASCJVjtKYe3AT+LPbuKXk5AT+LObwKUw6AS9LOcxGQy3AT9NQf2FRywAU+PSh6JU33AVAQTj+OY+DA' +
        'WBRUkBTbECAWCSUlBUbEAAWBRTlATaD+AV/PRi9QZ+7AU+PQi7OW7+AV+PQi6PU79AU+PQi4OU69AU8NPf2LS22AT7LNc0IRx0AT7KMb0HQv5AT7KMazGPw1AT6JKYyFOptAS5HIVvDLkbAR' +
        '5GGSs/HkUAR3FFQq8FhDAQ2EEOo6EbBAQ2EDPp7GWBAR3HHTuAMXEAS5JJVxCOWPAS6KKWzCPbTAS7LLY1ERhVAT7MMa1FRgSAT8PPc3HTdcAT+QSf5IUUgAUAUXi8KWLgAUCZdmAOcDgAUC' +
        'fkpCPe8dATCinrCQe9dATDjorCSf+eATDlnqAPc7cASCklo+Na4ZASCjkn9LZ3XATCllo+Na4YATDmmpAPc7bAUEmmpBPe9eAUDkmoBOe5eAUDhnnBOezfAUDgopDPfmiATDinpDNegfATCi' +
        'mnBMcgcATBimnBMdhdATBimmBMcfcASBilmALaXbASBilmALZQaASAill+KXIYARAhkk8IUWUAQ/gih5FRaQAQ8cec1BNSMAO5BGXxAKRMAG2/FZwJ3ZJA+rfB4MnwqL',
        'JALJCGJPEJSGJUIJVHJWJJVGJXGWVFeaEgaEibEkaEjZEgaEdbEdbEcbEbbEYbEWbFWbFacEcdEeeEeeEdfEceEbeEdfEfgEggEhgEggEhhEihEjiEliEjjEkjEkjEikEhjEhjEhjEjjEliE' +
        'lhEliEmhEmiEniEqiEsiFtiGuiGvjHvjHwjH0iI1gJ1MKjAM',
        'AAeADeAHeAKeANeAPeAReASfAUfAVfAWfAXgAXgAYgAYhAYhAZhAZhAZhAZhAZhAahAahAahAagAagAagAagAagAafAafDafGafKafOafSafWafZbfbbfccfdcfedffdffdgfdggdggdghdg' +
        'hdgidgjdgjdgkdgkdgkdgjdgjdgidghdfgdgfdgedgedfddfddgcdgcefcefcegcefcefcefcefcefbefbefbefaefaefZefYefXefXefWefWefVefVefWefWefXefYefYefZegaegbfgcfg' +
        'cfgdfgdfgdfgefgeggeggeggdggdggdggdggdggdggcggcggbggbggbggaggbggbggcggcggdggdggehgfhgfhgfhgfhgghgghgghgghgghgghgghgghgghgghgghgghgghggighighighig' +
        'iigiigiigiigjigjigkigkigkigkjgkjgkjgjjgjjgjjgjjgjjgkjgkjgkjgkjgkjgjjgjjgijgijghjghjghjggjggjggjggjggjghjghjghjgijgijgijgjjgjjgkigkigligligliglig' +
        'kigkigkigkigligligligmigmigmigmigmigmigmigmigmignigoigoigpigqigqigrigrigsihsihsihtihtihtihtihujhujhujhujhujhujhujhvjhvjhvjhvjhvjhwjhwjhxjhyjhzih' +
        'zih0ih1hg1gg1fg1dg1bg1Zg0XgxUguRgoMgiGg',
      ),
      register(726.4,
        'AWcdq4u/AYfanyv/AWeYnyu/ASfXn1t/AReYn4t/AQdZn8w9APdao2z/AOdanzv/ANeYmxt/AMdanvu/AMcbnwu/ANdbo4u/ANean3s+AMdco3r9AMedo4w/AMddo5u/AMcfp/w/ANcfp9v/' +
        'AObfq7v/ANcfp4w/ANddo5x/AMdfo9x/ANeeq/w/ANbeq7s/ANYhs4t/AQblt74/AScjs93/ANddqzz/ALbcruz/APbhr+0/ASconyz/AUbmn28/ARffs/3/ANgbs8y/ANgcs/w/AOfgp8t/' +
        'AOggp/v/APifq/x/APhfq/r/AQgfq2r/ARghq1v/AThgr3w/AShgt+z/ARhgs9y/AQgfq+y/APieq/v/AQhdq/w/AQfdq/1/ASffs/2/ASfgu/7/AQger/+/APhcq+0/AOibr/y/ANhZp7x/' +
        'AMhao6y/AMgbo7v/AMfbn+v/ANgao8y/ANgao/0/ANfap79/AOgar67/APiex/5/ATji390/Akqz/28/',
        'AuAZOkQ7A3EWSlVCA7GXUmYLA+IZXqcUA/JaZufYAAJbcwidABJcdylfABJdf2ngABIdg3nfACGdi5ofADGej8qgACEeh5pjACEeh2niADEhl7qkAEFko9rjAEFkp+tkAEEko4tlADDjnnqi' +
        'ADBhjhlbADCijjlYADElnmodAEFpszsmAEFqsvrkAEDmnincACAeYWcVA97XLSSXA74VHYDfA/8ZVoM9AA+aXqQ/A95YQsL8A1wOy1r/A0uRrzl3AADicuR+ACIjdvUQACGjcpVPACEibhWN' +
        'ACFjdiZQACGkchaSACGhaWZPAADbUQVKA+BXOLQ8A9BWNKPxA/EZSOR/AAGcWSWGABHgcYcSACKkiZiaADLkjjjbACKihrjaACJgdogSACKif4gUAENnm/keAEQrpEmiAFRtrGnkAGQutFro' +
        'AGOvwGxrAGMvwG2tAGMuwD2sAGMtwE1qAGNsvE2nAGNruE2kAGNruG6kAHNtwMAlAGLvtb5DAEGusa6K',
        'rAGpEEqLEsSEtVFuXFvYGxaGycHzfHxhGsgEthFvjGtjFtlFpmEjmEfmEglEjlEpmElmEenEXoFPiJQcJnhGufGZfHJZHJRHbcIucGraFhhEgiEjgEifEZgFQfIOdJTcHVdGXfFahEahEZgE' +
        'VdGXbFecEidEjeEkgEihEhjEgiEghEggEhdEiYEiPEfAFVAI',
        'rCfrFfqIfqKfqMfqOfqQfqSfrTgrUgsVgsWgsWgtXgtYgtYguZguZguZguagvagvagvagwbgwbgxbgxcgxcgxchydhydhydhzehzehzfhzfhzghzghzghyghxghwghvghughsghsghshhthh' +
        'uhhvhhvihwihwihvihvihvjhujhujhujhujhujhtkhskhrkhqkhpkhnlhmlhklgjkghkggkgfkgfkgfkggkghkghkgikgjkgkkgmkgnkhpkhpkhpkhpkhnkhllhjlghlgglgflgdlgclgalg' +
        'YlgWlgUkgSjfQifOhfOgfPffRffWffcgfiggoghshhvhhwghughrghmgggfgZfgTffMefFdeAceAaeAZeAYeAZeDaeMbeUcfcdfiefoegsegvdgwdhwdhvdhsdhpegmfgkggigghhghhghhg' +
        'hhghhgihgjhgkggkggkggkggigggggegfcgfZgfXgfVgfTgfRgfQffPfePfePefQefSeeTefUefVefVefWefWefWefXffXffYffZgfagfagfbhfbhfbhfbhfbhfbhfahfagfagfZgfYgfXff' +
        'WffWefWefWefYdfadfbdfddffefgefhegiegjegjegkfgkfgkfgkfgkfglgglggkggkhhkhhjhhiihiihiihhihhihhihhihhihhihhhhhhhghhghhghhhgghgghfghfgheghegidgicgicg' +
        'ibgjZgjYgjXgiVgiTghRggPffNfdKfbGfZDfWAe',
      ),
    ],
    [ // o
      register(264.8,
        'Achhqu4/3+oippnnpt+xqiBHMap4//7/2w661x1///64DFKRqz499/640wqw2///22DEKQtxw025ypwwkvs16+w6EDKSlquw19ympqfnr949wvEDKUjqww15snpshqr73zuzEDKWhpzx46rn' +
        'qwoso77yzyEDLVhpyw22qmptkzp/84wwEDLVgpxw21rmqvusn884x0EDLXfn1z2xmkr4qpp//up4EDLXfn311vklvzjpu//vq8EDLWen201vllu3mrs//tr+EDLXen320tjmvsinu//tt/ED' +
        'LXfo35zsinuoipz//pw/EDLXfo23ysjosnjp0//u1/EDLWen44ysjprojpx//u2/EDLWen73xrjoolirw/9w6/EDMWfo62wriookjuz/6u8/EDMVfn7zvqinmknvw/+w2/EDMUdo8zvqhonj' +
        'jqs+/t1/EDMUdo70wqgnmimsw//2//EDMUfp4ywrfpmgpvv9/x7/EDMUep6zwqeomgmsv9/z//EDMUeo5ywqemkhlqr+/u7/EDMTdn4yvqenlgkqr8/w6/EDMUfp3xxrdnliort//3+/EDMT' +
        'fo4ywrdmkgnqq8/z5/EDMTeo4ywremlinsr8+w7/EDMSdn5ywrellhmqp58w6/EDMSdn5ywrflljmpp8/u2/EDMSdn4xwrflljlon7+u4/EDNScm4wwsfkljmpp8+u2/EDNScm3xvqfkkimq' +
        'p7/y5/EDMTdm5xvrelkglqq6/5//EDMUdn6xtqclkelrt5+v//EDMSdm4wtqellglrr6/x9/EDMScm6wurelkfkqo5/z//EDMScm4wuqelkhlqp7/z//EDMTcm6wtqelkfmsr5/v//EDMScm' +
        '7wsqekjeltr5+v//EDMRcm4wtqfklilsp7/v6/EDLRcm1wtreklgkro5/v//EDKSdm5xtqfkkfksp5/w9/EDKSdn5xtqdkmflrq69u7/EDKUeo4xtrdklenss89w//EDKTfo4ytqdjjdnsr7' +
        '+y//EDJTfp5xtqejkeour//0+/EDKTfp4ytrfjkdmrp7/18/EDKSeo4xsrgjkdlsn6/2//EDKSeo5xsrgikelsn3/z//EDKRdn3xtrijmjmsl4/08/EDKRdn2xtrhkmjltn3/x//EDKQdm3y' +
        'urgjnkkso4+v5/EDJPdm1ztqfkmgjsm3/0//EDJRfo1wsqckmfmtr//y7/EDKRgn0vuqbkodovs7/4//EEKRfn0vurblodovu+/7//DEKPfozvtpbmoelvq4/w//EEKOenywsqbkmfjro5/y' +
        '//EEKMdm1wsqelokjuo2+03/EEKMdmywurgnqmktr5/01/EDJQho1wusestmtwu69/9/EDKcoq/22wq1yl1s//1///EDTXu/2/6/5/9w60//////',
        'AYgip/LnLyhuHYiT8mIAwWAZiinPCgJ0t0AWr6DM3TrnAbmkng9a2Nv4/YyttxjEOeAconeo/g7Y5/buDNdxg8JWAconVo+f5a9CbxENS2q2JVAankPl4Y1b68RnwkiwOttcAamiMj0UxZ35' +
        'MgoZesHnaQAamjMk1VzZ46NhrbhvHoXQAanlMl2X2b48OkxZhxKyPQAanmLj2X5b37OqATdxT4BHAZmnJi4X7a15Pz+PZzY28BAZmnJi4W7a04O1+NV0Yz4AAZmoJh6X8Zy3S37MU5bux4AZ' +
        'lpIh8Z9Zx2V24JR+grsvAZlqIi+c9Zx4Y33JV+hrtDAZmrIiAe9Zx7a23LY8hsvIAZmrIiDh+Zy8Z02LbAjq0KAZmrIiEi+Zy8Z02LdAkqyHAZmrHiCh9Zx8Yx1Mb6iqtDAZmrGiCg9Zy8Yv' +
        'zKZ3bnrEAansGiHh9by+YwzLa9eosDAansGjKj+czBZy2RdDgtwCAantHkJj+czBaz4ScBers9AansGjHi+c0Aaz4Rb8crp9AanrGjGi+c0/Zy3Qa5ZqoCAaosGjIj+c0AZy4Ra6bsm8Aaos' +
        'GkJj+c1Aay4Sa6ctp4AaorGjHi9c0+Zw2PZ1Wqs9AaorGjEh8b19Xv2PYyTpr8AboqGjCg8b29Yv3QYxSrp3AaoqGjCh9b2+Yw4RYyTrp1AaoqGjBh9c2/Zx4RZ0Wvw7AaoqHj/h9c2/Zw3R' +
        'Z0Xx0AAZoqGj+g9b1+Yv1PY0Xmz+AZnqGi9f8az8XuzMXzUfl8AZnqGi8f7Zz7WtyMXyUgq6AZopGi7f7Z08WsyMXwSfu7AZopHj6g8Z09WsyMXvTiu8AZopHj7h8a09XtyNYyYir5AZopGi' +
        '7g8Z09WsxMXxXfl3AappGj7g7Z19WtyMXvYjm5AapqHj7h8a29XvzNZxail9AapqGj8h8a19XvyOZyejo+AapqGj9i8a09YwzQZzflq/AaoqGjAj8a0+Zx0Qa0hmtAAaoqGkBj8a0+Zx0Qa1' +
        'gls+AZoqGkBi7a09XvyPZzdjr4AZoqGkBi7a1+XvzPbydir4AaoqFj/i7Z19WuxPcwagx+AappFi/h6Y2+WuxOcvXkq+AappEi+h5Y39VvxNcvPpn5AbqpEi+g5Y39VxyMexRso4AbqpEi+g' +
        '4Y39VyzNgzSsmJAbqpFj+h5Z18Wx0NfyTqqKAbqqFlCj6a08Xx1Oe1bquKAbprGnFl7c1+Zx5Th6gpvJAcqsHoGn9e2Ac08Xl+hu4OAcqrGnEm8c1/a05Um9du6PAcqrEkBk6a09Y02Qj3Ts' +
        'zFAcrqDh+h4X07Vw0NiyPrwEAcrqDh8g4Xz6Uv1MhzQuyGAbpoEg8g4Wt4Sr2MayJxyBAZpnHe/f8Ul4UdyGW0D93tAZteQeJi/Uc8Za7LE1F+/w',
        'JAaJCOJQKJRGNSITUFVXEUZEVZEZaFbcGccHhdGlfElfEjfEjgEkhEigEggGjhEnjEniEkiEihEkiEkiEihFegHcfHcfGafFafFdgIfiHdgHafFafFbgGbgGZfFafGdgIhhHkjGmjFmjElkE' +
        'jiFgiGdfHceIdeIhfGphHvjIujIqhHjgHecJhaL2bX4bZ4FS',
        'AAZAEbEIcELcEOcEPdERdESdEUdEVeFWeGWeGWeHWfJXfLXfNXfOXfQYfRYfSZfTZfUZfUafVafUafUbfUbeUbeUbeUbfUbfUcfVcfXcfYcfZcfadfbdfbdfbdfbdfbefcefcefdefeeffef' +
        'hefiffjffkfflffmffmfflfflgflgfkgfjgfjgfjgfjgfjgfjgfjgfkgfkgfkgfkgfjhfjhfigfhgfggfggfggfggfhggihgjhgkhglhgmignignignignignigmigligkigjhgjhgihgihg' +
        'ihgihgjhgjhgkhgkhgkhgkigkhgkhgjhgihghhgghgfhgeggdggdggcggcggcggcggcggcggbggbggbfgafgafgafgZfgZfgZfgafgbggcggdggdggeggehgehgehgehgdhgcggcggbggagg' +
        'aggaggaggaggaggaggbggbggbggbggbggbggbggaggZggZggYggYfgZfgZfgaggaggbghcghdghehhfhhghhhhhiihjihjihkihlihlihlihlihlihlihmihlihlihlihlihlihkihkihjih' +
        'jihiihhhhghhfhhfhheghdghcghcghbfhbfhbfhcfhcfhcfhdfhdfhefhffhhgijgilginhiphirhisiiuiiviiviiviiviiuiitiisihrhhqhhohimghlghjgihfigfieeieeideiddiedi' +
        'hdikdiqdivdh2dh+dh/ch/bh/ah/Zh/Yh/Wh/Ug',
      ),
      register(537.0,
        'ATu63u1u1/9FCn4/x85+//HBk61r1z6//HBh79q0x7//HBh/2s54///HBj54w/7+//GBj46z827//FCi97x836//FCi/9v+6+//FCj/9z889//FCj/71/////FBk/55/////GBk/71//+//G' +
        'Bi84y/++//GBh95y/////FBh/4z//+//GBg/3y/+7//GBf82z/85//FCg/2v//7//FCg/3v/96//FCg/4x//5//FCh/40//5//FCh/4z//7//GBh+4z/////HBi/5x17///HBg37xz3///HB' +
        'g4/vx3///HBi2+tw76//HBi/8wz/5//GBh67xz/6//GBh76xz/7//GBh69v1////GBh6/vy9///GBi39t0++//GBi9/s1/8//FBg2/s098//GBg5/sx6///GBh3/sz78//GBi5/s07+//GBh' +
        '5/r18///GBg39r0/6//GBg6/s1/+//GBg5+s299//GBg2/v166//GBg89u168//GBf26rz5+//GBf65sy77//GBf64sz+9//GBf39ty66//GBg79u057//GBf47t076//GBf66sy/7//GBf8' +
        '5ry/+//GBf65qz/8//GBg78p3/7//GBh67o3/5//GBh4/oy/2//GBh9/q4/4//GBg58r1/4//GBf44q0/2//GBf74tx/8//GBd82xu/9//DDey/zv/6//AMq57ts355/',
        'A742KPNctzWA745pDDE17IA64/p689CDEA74Fq578GD+A64Dj036M42A64/jvtYeuzA54/loWWer2A53+pkZXfr7A428phbWeq9A415pdeVdqOA300pchUeqQA30vogkRemMA318ojqRdkKA' +
        '427ok4PcfJA424nl7PbeIA314oo4OdeFA31Ano1LcdEA30Anq0KZaDA30+ou4KYYEA309ow9KYYGA206nyRLYXIA2z4nzaLXWMA20vmyZMVSaA20onuBMJNlA21nms8I6DfA12ons6E15cA1' +
        '1qpt7D01ZA21srt9F24gA420ps9G46iA435os/G79jA33zowEL+AsA33sqyKQCEzA23qryMSFE1A23rrzNREHoA34ws1MRGJqA34xs2NSIHlA34wt2PTLKPA34wt2OUPNFA44ws3OURTLA45' +
        '1t3NVSXKA461s4PUTqKA550s3PUV0MA452r3QVX0KA452p2NTXeEA455oyIQTXBA467owDNOSBA558ovBLJKAA558pvCNJECA454pxGONIBA453pxHNQLBA567qxFOOOCA568qwCOJQDA56+' +
        'qvBOHMDA558pwCNLXBA441rzFONdBA43vr1KPNHDA44to2MRPHHA34wp0LOQCGA35zpxGIL7FA35zpvBAG3BA34xnr7+9tAA22yjj12wlDAzwijk/t6uEAvrh5lHoBvo',
        'JAOJAOJTNJXNJXMJUMKRMQTIVUEdUEjXHkZIgbFebEdaEcaEaaEWaEVcEVcEXbEZZEcaEheGmhKqjNpkMjkIdhEbgEefEkhImhKlgIigHkhIlhJlgJjgHhgGghFghFihGjiHjiHihGhhGihH' +
        'lhIkhIigHggFffEffEeeEfdFieGjfIkfImfKrfNweM0ALwAU',
        'AAfDDfFHgGLgHOgIRgITgJVgJWgJYgIYgIZgHagHagHagGagGagFagFZgFZgFYgGYgHYgIYgKXfLXfNXfOXfQXfRYfSYfUYfVYfXYfZZfbZfdZfeZfgafhafjafjbfkbgkcgkcgjcgicghdg' +
        'gdgfdgfdgedgedgddgddgddgddgddgddgcdgcdgcdgbdgadgZdgYdgXdgXdgWdgWdgWdfVdfVefVefVefVefVefVefWefWdfWdfXdfXdfYcfZcfZcfacfbcfcdfddfeegfeghfgiggjggkhg' +
        'mhhnihoihpihqjhqjhqjhqjhpjhojhmjhljhjjhijhgjhfihdihchhchgbhgbhgcggcggdggeggggghhgihgjhgkhglhgmhgmhgmhgmhglhgkhgkhgjhgjhgihgihgjhgjhgjhgkhgkhglhg' +
        'lhglhglhglhglhglhgkhgkhgjhgjhgihgihghhgghgghgghgghgfhgghgghgghghhghhghhgiigiigiigjigjigjigjigjigjigiigiigiigiighhghhghhghhghhghhgihgihgjhgjhgkhg' +
        'khglhglhglhgkhgkhgjhgjhgihgihghgggggggggggfggfggfggfggfggfggeggeggefgefgefgefgefgffgffggfggfghfghfgiggiggjggjggjggkggkggkggkgglgglggmggnggoggqgh' +
        'rghtfhuegvegwcgxbgyZgzXg0Vg0RgzNgyIgwAf',
      ),
      register(718.4,
        'ATpqq025AKyprx3/BJustz7/BIpvu15/BHswx97/BHvwy97/BIywz/+/BJvvv/5/BJquu75/BIqxu75/BIrsr/5/BHurr/6/BHztr85/BItss76/BIror/2/BIppu/2/BHqnt/0/BHrou/1/' +
        'BHpos/1/BHnns+3/BHnms75/BHnqs96/BGnnt83/BGolr71/BGplq/2/BGomr83/BFmlq94/BFomx86/BFpr2/+/CFqpy/7/CFpmx75/CFqny/5/CFooy93/CFomw/4/CFmn0/4/CFpoy67/' +
        'CFrmy/6/CEnlt67/CEllq28/DDmlpy3/DDjmq14/DDior14/DDknw79/DDjou4+/DDhqt36/DDipt47/DDjus43/EChst52/EDhtx/5/EChqv83/EChry/7/EChsx/7/ECfqw44/ECgsy72/' +
        'ECgq0/5/ECftz/3/ECfsy/5/ECft0/3/ECftx/1/EChsy/5/EChr0/5/DDjr2/4/CEly3/3/BHty3///',
        'AlynViYoAnnndjjmAoqohnptAnrmhoqrAmpmekmgAmnpcbjaAnqrhfp5ApvtozzwArvuox2pAqtulwzmAotpivthAmsmeVlaAmskaQfPAnsmbZleAptndgriAqtnfotqAqtniovtArtolmxw' +
        'ArunljwyAqvlhcrtAqvjdbqrAqvkecruArvmjhtyAruomkuxAswnmirzAsxlmfnwAsxlogouAsxlpfqsArxjhbqNArxhcZpOAsyhcapHAsxjedrHAsxmklvCAtxmnsy6AtxhdlsuAtybSUhe' +
        'AuzdbqmiAuzjm4x6Avynq717Aw0nr7yjAx2ms8ykAx1mt90kAx2ls+4WAx3lt93bAy3nv/3jAy3oxB5nAz4pzE9sAz5ozE8uAz4nwB6tAz4lt72tAz5ip4yrAz5jp7woAz5lr9zqA05ir9zr' +
        'A06dp6ytA06dnyxuA06dnxyxA06dpx0zA06fps01A06hno04A06imm13Az5jkcxsAy6lfVqmAy7sQWki',
        'UAMVHLSNKNPILQFLPELPHTQLaPKZRLRSKLTGLREPTKaUKfVIhZGiZGkcFidHbcKacLieHmgElhFkiGliFjgGdeKZdMZfMcfLigHlhFbeMOaKWdOmfGuhEslEpoEnoFmlFmmFnoFopEppEorE' +
        'kqHjrIhrJipJnqFnsFjtIhsJgsKgsKgrKfoLejLebLdLLcAM',
        'UDaUGaVJbVMbVObUPbURbTSbSTbRUcQUcOVcNVcLVcKVcIWcHWcGWcGWcFWcFWcGVcHVcJVcLVcNVbPVbRWbTWbVWbXWbYWbaWcbWcbWcaWcZXcXXcVXcTXcRXcPXcMXcKXdJXdHXdGXdFXd' +
        'GXdHXdJXcMXcPYcTYcVYcYYcaYcbZccZcdZcfacgachadhbdibdicdicdicdicdjddjddkddkedkeejeejeeieegeeeeedeebeeaedZedZeeaedcfeefegfeigejgelgelhemhemhemhemhe' +
        'lhelhfkhfkifkifkifliflifliflhflhfkhfjhfihfhgffgfdgfcffaffZffZfgZfgZfgZggZggaggaggbggcggdggfgggggiggkgglhglhglhgkhghggeggbggXfgUegQegOegOdgPegSeg' +
        'Wegafhffhjghmghpghrhhthiuhiuiiuiitjiskirkjqljqljpmjomjomjnmjnmjmmjmljmljmkjmkjmkjmkjmljnljnljnmjnmjomjomkomkonkpnkpnkpnkpnkpnkpnkpokooknokmoklok' +
        'kokkokjokjokjokiokiokhokhokgokgnkhnkinkjnklnkmnknokookooloolnolmplmpllplkpljpliplhplhplhplgplgplgplgplgplgplgplgolgolgolgolgnlfnlfmlfmkflkfkkekk' +
        'ejkeikegkefjedjebjeZjeXidVidSidPhcLhcHh',
      ),
    ],
    [ // u
      register(269.6,
        'Ahbi63t6t/yx/2nwz88249ARWg3/////////////////AQQaz9////////x9//////APQb87964x7///y26/////APQc35665y9//+u4//////APQc14753x7//9u3//////APQby4876y8/' +
        '//v7//////APQc25442z5//9u2//////APQb1z122x6//9u2//////APQcz1244y9/89u5///+//AQQg00z16z//32q3//////ARRj20z124//22r4//////ARSjzzy125/801r6//+///AS' +
        'Snzyy1457602u7//8///ASSmyvx25/54y308//////ARSswxy4/856z4x3//////ARStvxy5/024z4w4//////ASSpuxz57y24z3rx//////ASTqtxz56z2236qs//////ATTmtw17614151' +
        'qu//////ATUlsvz84z4y2ypr//////ATUlux063x6v3wnq//////ATVisv152x6w2uou//////ATWiru262x6w2ums//////ATWjst571y4w2rlv//////ATWitt360x5x2slw//+///ATWh' +
        'ts760x5z0pl0//8///ATWjrr770y4y0qlz//8///ATWjtt36zw4y2sly8/8///ASWjrt34zw3z2vlx9/////ASWgsu43yw400tkw//////ATXftt85yw40ztlx//////ASXetv94yw5yztmt' +
        '//////ASXest64yw5yyrlv//////ATWfuv85yx5zzrlv//////ASXfuv44zv5y0tlu//////ARXctu230t5yztms//////ARXcsu982t7yxrlw//////ASXcqu84yw/0xqlx//////ASYcsw' +
        '52yu8xxsmv//////ASYbrw51yu/yysmv///+//ASYbrw40yu+xxsnw//////ASYatz/2yt/yxsmv//////ASYZs0910s+wwtnu//////ASYZqz70zt/vwsou//////ASYar1+0ys/wxtov//' +
        '////ASXaqz90xt/xwsqx//////ASXaqx/2ws7wvqow///9//ASYapy/0yr8vwtou//////ARYYpy810p/vxtnr//////ARXYpw800o6uwrnp//////ARWYou51yo5vwqno//////ARXZow22' +
        'xm5yxsoo//////ASXZow41xm50wqpq///9//ASXZpu5zxm41wppr///+//ASXZpt4zxm31xqpr//////ASXZpt70xm42xqqq//////ASXZps7zwm23xpqr//////ASYZrt4zun32wnrq////' +
        '//ASYYrv2yuo22xntr//////ASYast5zsn30xjwx//////AUXbzv/5zw/97p37//////AceV067//1/9/2////////AOoks38785/+/7//7+////',
        'AHoevHfHi0910m2nR2/QN5AGre0Upop4ZZ1hq4b2Giq5AGsc4d6ezHOtNep32Ucer9AEsa7h8ZwFJrNlt26TgJvFADrZ9h9YwGMrQov26TiLmDADsZ8h+ZxIPuTpz6CYhRjqADsZ7h+ZwIPv' +
        'Uo08CagSfZADtZ5e9ayKPyWp4AJcpUhIADtZ7hAczLNwWr7DMgsTyDADtZBmBd0JP9aw5FQioQSwAEsZCoBf5JXMe16KbitCLuAEtbJrDh9NrRi79PbfB6MqAFteOuEj+StTl+BVwVH6PvAF' +
        'ufOuEjAXvTl/Ef2KI8XlAFueMtFjCYtRj8FjyIJ73NAFufOsFjAYqPh4IgsGI3IMAEukNrEj/ZpOg4LeoCFyeLAFuvOsEjDbrRi/PhoBAxjJAGu1SvElJfxXmNVksEKDkuAIw6U0GrPl2evV' +
        'Zn2ONMBqAJx6T1JxSp6gzYbo5VQWCqAJx7T1IyTp7e1Zbm6bQX8nAJy6T1HyUn8c2Zai7aQVwmAJy6S1HyUl6Z1YZf4ZSSHsAJy6S1HzVj4Z1YXb7UWTT1AJy7Q0H0Vi5a3YXa+XVRclAJz6' +
        'R0J1Wi6c6ZZd/aSQlpAJz5Q1K0Wi5c5ZZd9YRTnsAJy5P0IyVi3a3ZYc6TPTofAIy3OyIxUg1Y1VVZ6RPS2gAIy3OyJyTf0Z1VVY7USQJhAIy3OyMzTf1b2VVY7YWNqdAIy3PxJzTf2b1TUZ' +
        '2YVLtdAIy3RxJ0Tg3b2UVZ2aSLrgAIz3SyJzUg3a3VWa2YTNpsAIz2RvJxRd0XzQTXyNKJyrAHy0PsIwNauUvJPTuO/G2oAHy0PtM0NZvUvKNSvRDFDoAIz2RvP2Rb2YzOQW1bJIGlAI02Rw' +
        'P2Sd5a2RTb5eLNKpAI12QwP2Sd5b2RUd6gPQQrAI12RwO2Sd5d1QUe5gNQWqAI12RuL1Rc2c0OTd4eIPSqAI11RtL0PZzbyMSc2ZGQniAI10QuL0PZ3byMSd2VFSpVAI11SxP1Qa+c0PTf3a' +
        'ISYSAJ12T0V2ScEf3VXi8eMWYwAJ13U1Y4UcGf5XZj/iPdg0AJ12T0W4TbDd3VXg7f4eqzAI00QwR1OY6YwMRayZqcdcAIzzPuMxKW2UrHMVrT3YTcAIyyOuMwJW1TqHLTqR6WTjAJyyPvNw' +
        'JU3UrHLVrQ3VHtAJyzPwLxKU4UrHLUqNuUK5AJxzPwLxKU5UtILVsOyUmGAJx0OvKwKT4UtILVqN3T8NAJxzNvKvJS3SsGJToN4P2UAKxzNuOvLS3TtHJTqP2O0YAKy0PvRwMT6WvKMWuS9S' +
        'miALy1SwRyOU8ayOPYxVBUwkAMz2UxPzPU9e2PSa0WDW04ANy2TwMyPQ7e1LTbxZGVn1AMytKv4wQI6YyFSYaHOJrlA4wrJ41SG8IZPCNNdFJZuZ',
        'IAWRMNTSHTUESWERWEOWELVFLUFSVEaZEfbEhcEhdEfdEacEZbEdcFkeEohEqhEqhEqhEphEphEphEqhEphEnhElgEkgEjgEjgEkhEjhEfhEbfEdfEhgEhhEggEfgEefEcfEceEffEigEjgE' +
        'ggEbfEXdEXdEZfEagEbgEbgEbgEcgEfhEkiEtiG0eI1FMiAV',
        'BFeHIfNMgPOgRQgSSgSUgTVhTWhTXhTYhTYhTYhSZhSZhSZhSZhRZhRZhRahRZhQZhQZhPZhOZhNZhNZhMZhLZhLZhLZhLZhMYhNZhOZhQZhSZhUahWahYbhabhbchdchedhfdhfdhgdggeg' +
        'geghehheghegheggeggegfegfegeegdegbegaegadgZdgZdgZdgZdgadgcdgdegfeggegifgjfglggmggnggoggphgphgqhgqhgqhgqhgqhgqhgqhgqhgqhgqhgqhgphgphgphgphgohgohg' +
        'ohgphgphgphgphgqhgqhgqhgqhgqhgqhgphgphgohgohgnhgmhgmhglhglggkggkggkggkggkggkhgkggkggjggjggjggjggjggjhgjhgjhgjhgkhgkhgjhgjhgihghhgghgeggdggcggbgg' +
        'bggafgbggbggdggeggfggggghgghgghhghhghhghhghhggggghggggggggggfggfggfggeggeggdggdggcggcggcggcfgcfgcfgdfgdggeggfggggghgghggiggjggjggjggjggjggigghgg' +
        'gggfggdggcggaggZfgYfgXfgXfgXfgXfgXfgXfgXfgYfgYfgZfgZggZggaggaggbggbggbggbggbggbggbggbggbggbggbggbggbggbggcggchgchgdhgehgehgfhghhgiigkigmigphgrhg' +
        'thgvggxggyfg0dg1cg1ag1Xg0VgxSfuOfoJfiDg',
      ),
      register(540.4,
        'Acyztz4tq82BHkyyty68//CFfz1wx37//CFe05/26///CFd01338///CEcz018////DDb2zz+////DDc0z17////DDe1234/7//DDe3344/9//DDd6027////DDb5zz7////DDb4y05////D' +
        'Dc5z078///DDd3yy6////DDd6yy56///DDd1xx4////DDe3yx699//DDe6yv58+//DDe1yx579//DDd3xx479//DDd3yx49+//DDc2xx3+///DDc1xx4////DDd1wu47///DDd1vw268//DD' +
        'd1wu58///DDdzvu46///DDeywv58///DDexvu46///DDevuw46///DDewvy65///DDewvx69///DDfwwx78///DDfwwz+////DDewwz4+///DDewwz9////DDeuw27//+/DDfvx17////DDf' +
        'wy19////DDfuw19////DDevx1+////DDewx38////DDexw28////DDexx17////DDexx18////DDfyxz8////DDfyx08////DDfyxz8+///DDfxwy9////DDgzx1/////DDh4159////DDh4' +
        '14+////DDh/10/9///DDg/038+///DDg/0z88///DDh+229+///DDh/14//+//DDj/27/+8//DDj+699/9//DDj696//6//DEj6//6+///CFm+757/8//BHsy/v34n//',
        'A403HARPWbBA402K/QQPVhA51yN/OPLUZA52wXCJMGdVA42ucXDIBpTA43vdWBF6lSA56yfXGPplOA690hYQRZm9A7+1iXVTcmDA8/2laaYgpJA8/0ngcckwIA8/yojYch3BA8/xolWbd7+A' +
        '9ByppYcfzKA9Czrrbbk1OA+D2utddm/RA/E2uuegpBYA/E3vufipHWA/F5wvijsHWAAG4xxkltSTAAG4xykluRSAAH2xzjnsOSAAHyxzimrQTAAHxx1jksUSAAIzy3kltTPABIzz3kkuUWAB' +
        'Jw04llxWbACKv05mlzQaACKv06op0VYACLw17ss1WZADLy16tt5PTADKy15tu/NqACKy14svDMsACKz25tvFN8ADKz26vxGQDADL038xzHSNADLz3+x0NUNADL039xmSTLADL039vjQTKADL' +
        '039vpRTJACL127vfUQKACL028uJVPIACLy27t9QPIACLy25t8PTMACLy28u8MXPACLy29v7KWPACLy38w2JYSACLy26wvMXNACLy26vsFYPACKy15ur+YQABJyz3vxBZQABIyz2wy+bQABIw' +
        'y1vx7bSAAHux1uu4dVAAG0wzrt3aSAAGFwyor0aTAAGJwznpydXAAGEwympxgXAAGhuxkoxgdAAGXryimwgbA/FPqzkkveYA+DEoxijvaUA7/+0qUmWEoA89t1nIdEy0',
        'xAL2KG3bE3hE0iEvgFqeImcLkcMmcKpeJqhIohJlgLigLggKehJdhIcgHdhHfiJhjKiiLihLgiKgiKgiJghJghJghJfhJfgJegIdgIdgIfhJegIdfHcfHdfHffJggKhgKggKgfJffJffJffJ' +
        'feJfeJfdIedIfdJgdJfdJedIdcIdcHcaHdaIgZKkVMnDKnAN',
        'wDbyJc0Nd1Qd2Td3Wd3Yd4ad4cd4de4ee3fe3ge3ge2ge1he0hezheyhfwgfvgfugfsgfrffqffpfgoegnegmegleglegkdgkdgkdgldglegmegnegnegofgpfgpfgqggqggqggqggqggphg' +
        'oggoggnggmgglggkggkggjghighhghhghgghgghfghfggfhgehgehgeggdggdhgdggcggcggcggcggchgchgdhgdhgehgehgfhgfiggighighigiihiihiihiigiigihgihgihghhhhhghhg' +
        'ghgghgghggiggiggigghgghgghgghgghgghgghgghgghgghgghgghgghggggghgghgghgghgfggfggfhgfggfggfggfggfggeggeggeggdggdggdggdggdggdggeggeggeggfhgfggfggegg' +
        'eggeggeggdggdggdggcggcggcggcggcggcggdggdggdggeggfggfggggggggggghgghgghgghgghggggggggggggggggggggggggggfggfggfggfggfggfggffgffgffgffgffgffgffgffg' +
        'ffgffgffgffgffgffgffgffgfegeegeegeegeegeegfegfegfegfegfeggeggeggeggeggegfegfegfegfegeegeegeegeegdegdegdegddgddgcdgcdgcdgcdgcdgccgdcgdcgecgfbggbg' +
        'hbgiagiZgjYfkXflWfmUfnSfnPfoNfoJeoFeoAd',
      ),
      register(718.0,
        'AVumrpr7BHnft0s/BGkfs4t/BFmht2x/BFlku0v/BGqlz90/BGpky60/BFmny95/CFon0/9/CFnz554/CFm92/2/CFmx073/CFm0090/CFmy2/3/CFmp1/8/CFmkw78/CFmpx/9/CEmt4///' +
        'CElt3///DEk51/9/DDk91///DDmv3///DEmy5///CEmr3///CEmry/+/DDlw0/9/DDkx1/8/DDkz2/9/DDjy3///DDjz4///DDjv2///DDjuz///DDiw0///DDi01/+/DDi01///DDi70///' +
        'EDh41///ECix1///ECiy3///EDky2///DDkz0///DDk1z///DDj8z///DDjzx///EDjwz/+/ECix0/+/EChx0///ECgv0/7/FCfu2/4/FCft2/4/FCft4/6/FCes6/8/FCer4/7/FCfr6/8/' +
        'FCer4/6/FCes2/8/FCfr1/5/FCeqz/3/FCdm1/4/ECdm1/7/ECel1///DEgr9///BGjtv///ALvtx744',
        'Asqxq8xuAts0v+yrAvu41I9BAww42KABAwx12KBAAwytyD8+AxzqwA6/Ax0pxG/9AwzpxOD7AvzmzPF7AvxkyGD7AuxsxAC7Auxrw+B8Avzpx+D/Aw0rzID9Ax0v2NF9Ay1w3OH+Ay0u2OH9' +
        'Ax0qxDA6Aw0ow992Aw1lw6/0Ax1mx5A2Ax1pzS97Ay1r0W++Ay2u39BAAz3s39AAAz3o19/BAz3i0B99Ay3gyB65Ay3ix455Ay3mvu55Az3pvz56Az3qz366Az4o1996Az4n2E/3Az4j2EC2' +
        'Az4hz+/3Az4ix680Ay4it26tAy4ku68oAy3oyELpAz3x2GNqAz4u2DDwAz4pz38vAz4lx07vAz4iv06xAz4hu240A05gs041A16dsy53A27apv34A27Xp535A27Xq836A27Xo102A27Xmlz1' +
        'A27Ylhz0A17ZlsxxA16ZmzxxA16Yl2xwA26Yi6utA26XeCqoA16XbXmiA15ZVlpUAz2YLjkqAwyeKkgq',
        'mAIlFGmNFnREpQErNErNEqOEnQEgRIbTLZSMbSLfRJjTGpTEqUElVGeYKWZPUeOYcOfaJkaGnbEmcFkeGhgJeiLdgLegKhgJjgHkgHjhHiiIejKciMZiOagNffKifIkgHjhHhiJfkKhlJimI' +
        'hpJgqKgqKhqJgpKepLeqLfoKioJkpHlpGkmHhhJeWLXAONAK',
        'mAamEamHalKblMbmObmQbmSbmTbmUcmUcnVcnVcnVcoVcoVcpVcpVcqVcqVcrUcrUcrUcrUcrUcrUcrUcrUcqVcpVcoVcoVcnWclWcjWciWdgXdfXddXdcXdbXdbXdaXdaXdZXdaXdaXdaXd' +
        'bXdcXddXdeXdfXcgXchXciXdjXdlYdmYdoYdpYdqYdrYdrYdqYdpZdoZdmZdladjadiaegaeebecbeabeYcfWcfVdfUdfTefUefUefVffXefYefaefcdfddffdfgdfhcfjcfkcflcemdemdf' +
        'ndfndfndfnefmefmeflfflffkffjfgjggigghggghgfhgehgehgdhgdhgdhgdhgehgehgehgehgfhgfhgghghhghhgihgjhgjhgkhgkhgkhgkhgkhgjhgjhgjhgjhgjhgihgiighiggigfig' +
        'fiheihdihdihcihbihaihaihZihZihZhhahgahgbhgcggeggfggggghggiggiggjggjggkggkggkggjhgjhgjhgihgihghighihgihgihgjhgjhgjhgjhgjhhkhhkhikhilhiliiliimiimi' +
        'hmihmihnignignignignignignignignihnihnihnignignignifnienienienienienienienienifnifmifmigmihmihmiimijmijmikmikmilmilmilmilmilmilliklikkhjkhjjhiih' +
        'hhhgfggegfcgeagcYfbWfZTeXQeVMdSIcQEbNAa',
      ),
    ],
  ]},
];
// 42 pairs of pitch and level offsets per vowel, one pair every 30 ms.
// The mean pitch and level are removed. Values are in 1.35 cents and .095 dB.
export const contours = [
  'ggjflfjefcecfdjekglgkfeeYcWaXbcdfgdgXeWdbegghhliojmiggdfZgUhSiWiejklnnnnjlhihhihhhgg',
  'ggghgijkqmsmolikchafbececebcbaZZbbhelhjjgjhjjjijghhhkjklgkehegefeeeeefdeccdagbiehfgg',
  'gghhfgcfbgfjkmincmbkhkllknmnmnildicgcfcfcfefhgjgififefbedegfgedccZbXcWgXkakbhdhehggg',
  'ggghjiijehbfcegglirkunrnjldichegghijlklkjjhififhfggghidhXfXdbeeegdgcidnepfldecbcddgg',
  'gghejdldqdwhwkoiifjdnfuiwltllideZcbdbeYeWeVeVfYgeiilfmckbidieifidhagafdgeifjgiehefgg',
  'ggbbVYOWVXhbeeXfWfahckYlWiVgYhcicedXhUiWaWSVTYgdvjzktkplwl6l6l5k6l6p6s0uouhtdqblcigg',
  'ggYaQUJNBHBNQSZTYUcWkakgklmmjkfkdmYnXneohpfoemnm2o9r9q3nsikhgidkdkekhnfodnmnvmtknjgg',
  'ggeZfRfKcGdMgRfVaYYagbtdvcedYeegigggmg6h8h2exdneXiVmcninmqesAtAtJtzs8rxscuMxNwZrilgg',
  'ggYZQXJXCYGeRiehighgjgmdsb5a8e8j8k8i6gxhyj2iyjqjgkXmZmhkjifjalZlXlZmbmZlZmcmfjfifhgg',
  'ggnZqTmMZJQPMUIXHcKgNjSlYlWjNjLlUmcmclbncpdrbtauascnjiqgnffhekmnulukrjsiyh4hwjpkjjgg',
  'ggkcqarYoXzZ7YwXeYNfDnJmhctWjaRhFpKnkfudqfggQlHnKlThZfafZeYdbcob1b3ctejihofsgsjpglgg',
  'ggjdfbbZgaldheccVWPRXVjbsdufkdabaabeahfirjrlmlmlgkZiZhVeTdffrinjhkfkViLgMhYncrfpklgg',
  'gghebbdamclgmhkjdichjhnjllfjWaHPNQZVibpejfadSZUXXbZdifmkekYhcgYfZeZfXgdjrozsxrqojlgg',
  'ggaiakkm0n1nqhXcOaQZZWhVcVWTUVZXkapepgjgXeScdbpctepcjZdYXYSaScXcdckhmmmporqtmqmollgg',
  'ggfgbeUXUUcafgejbiQdIUORkZvkrnbjIaKTeYrjvqooSgKXLUTXjeokpmsovqvqtosnqlmjoirjojmikhgg',
  'ggicmZlWbOQMQPcVqcvgtgnefbbadcfeigqlwpwrtpikYgYgYiXjUiPhShclgohpjqenbkeniqiqgmfkgigg',
  'ggfaeVcPbLiQlSiRYPOPRUaZcbXbVcVcTcTeYhfkknpptqqqmploioeoiomnmnooqqnsmumuithtjqknijgg',
  'ggeeYdTeZepcpbeaVaPdRfUfVdVeVgahliohlhefXgchnhsgpfggahcjjipioigjZkclmlukviqilikikhgg',
  'ggidhacZabgcmcpajXWYScUeYccacZWcUfXhdhqgzgvhliejdkijohlhbjYlamglmknjikelendnemglhjgg',
  'ggffgegegedeZffeqcqclejfhgfhdhYhWiciejdijgqeqeleidhfifnevbwZjaQdJgQiXjXmQnQpfmmjligg',
  'gggdjdpfwiwitgmcgXeUgVmbrgriohiefbebbbVYUVWXaccicnfqdqWnUibkhofobndngoeobkdigigighgg',
  'ggdfbfaggkknlpnonpjqfnciXeUcYdahbnftlwoxpxptnplmkkihjdmclfighfhehbiWiSiPgMgNeWebfegg',
  'gggiekZkUjagjhtk3l4irfegbhegjhojpkqjsjkgZeZeddadUeYfifnfkgfhehehchahbggfjdfbbbdcfegg',
  'gggigjgmhqfraqYoYoXnakfkhkhihgfeccaaZaYdWfYhhkmoonrkpkilglhkchZehasYwZtXnUjSgVeZgcgg',
  'ggifjflegfVjPnRqSrSsUsXsZtgslppmugvanZdeajeklirewauXmZgecickekgkhjhikfqatTpPhUbabegg',
  'ggggfefdibkahYeYeafcgdhejemeoeodncnckceaYZXcbhekgkfighiijjiifhbhZiZkblemfngnhmhkgigg',
  'ggZbUXPVMUQXVabdggiiijfjdjbibgbdccebgZiYjXiWhXhYiaogwpystnmfohxq4z512yyuutpsiockdigg',
  'gghfheidjdleldjdhdgehgkhnhphpfkdbbUbWedigjfhefdfdgchcgbgcgdhejejdjdkekfkhjjjjihhghgg',
  'gghhfhejckbkakclelglillmlnknkomommilgkgjiikhifcfWgWhagcebeafcffdjakXkWiWfXfYhaichegg',
  'ggkfmeldicfeefggigjfkejeiehfgffgghhijjjifgagbihjmilfhdceZfZhahaiYiYiZjbjdjfjgifgfggg',
  'ggZaSTLNSHjH0H+M/T/X3cldWeSdacjfliijdidiikmnqqpsmtkskrlqkogmamYmaoepeqdqfrlvmuhpdkgg',
  'ggialTqNrHfIUKSOUTXYYdafiimlhlYhXgehjkhmclYjWiXidkkoorntjsepdniolqjqfpeogokqkpimhjgg',
  'ggnauTzNqGjGhGdJaMaPaSYVaYjdqjooeoWlXkbkVlJjFhSjrr0yqzVvQqgr4z75v2MuAnJjpo7vvtamZhgg',
  'ggdZXTLOEKOPfXsewjukskslumslljffcdddfehhiijkikhjkkmmmnmnkohmgmgmhokposnsmrmqhmchcfgg',
  'ggfchajaiajclekfefZdYcfdkhkjgjcibieigjhkjlpnupspknelfkhkhlfkcjYhXfaeffkhmihicfdegfgg',
  'ggjklpptryoxkwhwewdwfwjwkvkvmumqejUaOTOPTPcSgTdRWORMTNXQaTcUfWkXoaocicZZWYcajdlfjfgg',
  'gggffeffgghhfhdhdhdjdkdkbkYkVjTgPbKYMXTXcZlcsgwjtjohnhqkslqkljgidibiahbgehiimhmhkggg',
  'ggieldpcsbrcndiefgehdicicjcjeifigifidididjdjbjbidighigkfjfffafXgYhaidighjhjhigggfggg',
  'gggfbeVeVeZfdgjgmghgdgiisjwkvkqkjkfklmyn0npkfigjhjdjZkblfkgjgihhkgmelbgYXXSYWbacdegg',
  'ggjgnfsdvbtbpckdfeegfigjfjgigifieheigjijkklkkklkjjgjdidjgjjjkijiehXgRdOaNYPYXccfeggg',
  'ggZaSUZNkHkHiHiLkQkTjVnZufykwmplhhdfggljpnooimdjbkhnqryxz1s0gtUnPlVnfqkuhtZoVkZjfjgg',
  'ggdcdZfWjXnapcmcibfabZZZWZTZWaddgfbeRcPcagrlxqrqjmjkrmvqvstsqrpqrrrrmpfmYjUhZhdhfggg',
  'gghgggegbgdhjimjiicgbgbgcgiiliehbhchhiojpikhfgdgehghghegcfcfcgehkhujuikfdcdcfdgdfegg',
  'ggiehdiemfpfofggaiblfojpipeobpcqirlqhqcoWiNaGTFOGMTRcYhbmdneqftftfqfngmhlijjiiiihhgg',
  'ggmglgbeUcbeggegZfWeWdbedfYfTeafojylxknhffegjikiegYeZfbgehgiiiiifiehhhjihhdgdfffgggg',
  'ggeffdgdhdgehegfgfhfifiegbdYaUYTZUcXfZibjdididgefffgfhhjlmmolplrmskshpfnenfnglhjghgg',
  'ggdgdgghhhigjfjfjeieedacWcUcZdeeielekfjegdccbbdbhcleofpgnhkhhhehbicigimjokmljkijhigg',
  'ggefefihpluouppnkmilimjmjnlomomohnakWhWgahfkkmklhjfigihhfgeegckclcjbeYZWYVaWdYdaedgg',
  'ggniukukrijhchYiWjZkglomsntnsnongmYkVkUkUkWkcjkjtjykujihZfXdbceaeXcVbVeWhXfXXYUaYcgg',
  'ggfheicidklmtpyqvpmmciVeTcVdbfgihjgkejcjaiZhagchfhfhffhfkfphriqhmegbfZhZiZiZfaebfegg',
].map(x => Int8Array.from(x,c => alphabet.indexOf(c)-32));
