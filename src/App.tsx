import React, { useState } from 'react';
import { 
  BookOpen, Settings, User, School, Layers, FileText, CheckCircle, 
  ListChecks, Loader2, Printer, AlertCircle, FileDown, Edit3, 
  Image as ImageIcon, Save, X, Upload, Share2, Plus, 
  Trash2, ImagePlus, Download, FolderOpen, LogOut, Paperclip, FileUp, Sparkles, Phone, Copy, Calculator
} from 'lucide-react';

declare global {
  interface Window {
    mammoth?: {
      extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
  }
}

const PAKET_LIST = ['A', 'B', 'C'];

export default function App() {
  // Login State
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginData, setLoginData] = useState({
    nama_guru: '',
    sekolah: '',
    no_wa: ''
  });
  const [loginError, setLoginError] = useState('');

  // Form State
  const [formData, setFormData] = useState({
    nama_guru: '',
    sekolah: '',
    no_wa: '',
    jenjang: 'Sekolah Dasar',
    fase: 'A',
    kelas: '1',
    mapel: 'PAIBP',
    topik: ['Menyebutkan Rukun Islam'],
    jenis_topik: 'umum',
    semester: 'Genap',
    tahun_ajaran: '2026/2027',
    tanggal: '',
    ukuran_kertas: 'A4',
    jenis_asesmen: 'Asesmen Formatif',
    level_kognitif: 'Campuran',
    pg: 3,
    pg_kompleks: 1,
    menjodohkan: 5,
    isian: 2,
    uraian: 1
  });

  // Reference Material State (Menu Upload Materi)
  const [useReference, setUseReference] = useState(false);
  const [referenceMode, setReferenceMode] = useState('upload'); // 'upload' | 'text'
  const [referenceMaterial, setReferenceMaterial] = useState('');
  const [referenceFile, setReferenceFile] = useState(null); // { name, mimeType, base64, size }

  // App State
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [error, setError] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const [resultData, setResultData] = useState(null);
  const [activePaket, setActivePaket] = useState('A');

  // Bobot Skor Default (dapat disesuaikan langsung oleh guru pada menu Pedoman Penskoran)
  const [scoringWeights, setScoringWeights] = useState({
    pilihan_ganda: 1,
    pg_kompleks: 2,
    menjodohkan: 1,
    isian: 2,
    uraian: 4
  });

  // Kop Surat State
  const [kopImage, setKopImage] = useState(null);
  const [showKop, setShowKop] = useState(true);

  // Edit State
  const [editingQuestion, setEditingQuestion] = useState(null);

  // AI Image State
  const [generatedImages, setGeneratedImages] = useState({});
  const [loadingImages, setLoadingImages] = useState({});
  const [imageErrors, setImageErrors] = useState({});

  const showNotice = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleLoginSubmit = (e) => {
    e.preventDefault();
    if (!loginData.nama_guru.trim() || !loginData.sekolah.trim()) {
      setLoginError('Nama Guru dan Nama Sekolah wajib diisi.');
      return;
    }
    setLoginError('');
    setFormData(prev => ({
      ...prev,
      nama_guru: loginData.nama_guru.trim(),
      sekolah: loginData.sekolah.trim(),
      no_wa: loginData.no_wa.trim()
    }));
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (['pg', 'pg_kompleks', 'menjodohkan', 'isian', 'uraian'].includes(name)) {
      setFormData(prev => ({ ...prev, [name]: Math.max(0, parseInt(value, 10) || 0) }));
    } else if (name === 'kelas') {
      let autoFase = 'A';
      if (['3', '4'].includes(value)) autoFase = 'B';
      if (['5', '6'].includes(value)) autoFase = 'C';
      setFormData(prev => ({ ...prev, kelas: value, fase: autoFase }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  // Helper untuk mengambil data soal pada paket tertentu (kompatibel dengan backup lama)
  const getSoalByPaket = (data, paketKey) => {
    if (!data) return null;
    if (data.paket_soal && data.paket_soal[paketKey]) {
      return data.paket_soal[paketKey];
    }
    return data.soal || null;
  };

  const currentSoal = getSoalByPaket(resultData, activePaket);

  // Helper key gambar agar gambar Materi bersifat global, sedangkan gambar Soal unik per Paket (A/B/C)
  const getImageKey = (category, index, paketKey = activePaket) => {
    if (category === 'materi') return `materi-${index}`;
    return `${paketKey}-${category}-${index}`;
  };

  // Pengaturan Font Soal Berdasarkan Kelas:
  // Kelas Rendah (1, 2, 3): Arial 14pt | Kelas Atas (4, 5, 6): Arial 12pt
  const isKelasRendah = ['1', '2', '3'].includes(String(formData.kelas));
  const isKelasAtas = ['4', '5', '6'].includes(String(formData.kelas));
  const soalFontSize = isKelasRendah ? '14pt' : '12pt';
  const soalFontFamily = 'Arial, Helvetica, sans-serif';

  // Helper format teks Arab/Ayat Al-Qur'an khusus Kelas 4, 5, 6 (Khat Naskhi 14pt)
  // serta penulisan Bilangan Pecahan Matematika dengan garis horizontal sejajar
  const isMathSubject = String(formData.mapel || '').toLowerCase().includes('matematika');

  const formatMathFractionHtml = (str) => {
    if (!isMathSubject || !str) return str;
    return str.replace(
      /(?<![\d\/])(?:(\d+)\s+)?(\d{1,3})\s*\/\s*(\d{1,3})(?![\d\/])/g,
      (match, whole, num, den) => {
        const wholeHtml = whole ? `<span style="margin-right:2px;">${whole}</span>` : '';
        return `${wholeHtml}<span class="math-frac" style="display:inline-table;vertical-align:middle;text-align:center;line-height:1.05;margin:0 2px;font-size:0.88em;"><span style="display:table-row;"><span style="display:table-cell;border-bottom:1.25px solid currentColor;padding:0 3px 1px 3px;">${num}</span></span><span style="display:table-row;"><span style="display:table-cell;padding:1px 3px 0 3px;">${den}</span></span></span>`;
      }
    );
  };

  const renderMathTextNodes = (textSegment, keyPrefix) => {
    if (!isMathSubject || typeof textSegment !== 'string') return textSegment;
    const fracRegex = /(?<![\d\/])(?:(\d+)\s+)?(\d{1,3})\s*\/\s*(\d{1,3})(?![\d\/])/g;
    const nodes = [];
    let lastIndex = 0;
    let match;
    let idx = 0;

    while ((match = fracRegex.exec(textSegment)) !== null) {
      if (match.index > lastIndex) {
        nodes.push(textSegment.slice(lastIndex, match.index));
      }
      const [, whole, num, den] = match;
      nodes.push(
        <span key={`${keyPrefix}-f-${idx++}`} className="inline-flex items-center align-middle mx-0.5">
          {whole && <span className="mr-0.5">{whole}</span>}
          <span className="inline-flex flex-col items-center justify-center text-center leading-none align-middle" style={{ fontSize: '0.86em' }}>
            <span className="border-b border-current px-1 pb-[1px]">{num}</span>
            <span className="px-1 pt-[1px]">{den}</span>
          </span>
        </span>
      );
      lastIndex = fracRegex.lastIndex;
    }

    if (lastIndex < textSegment.length) {
      nodes.push(textSegment.slice(lastIndex));
    }
    return nodes.length > 0 ? nodes : textSegment;
  };

  const formatRichText = (text, isHtmlString = false) => {
    if (!text) return text;
    const str = String(text);
    const arabicRegex = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:\s+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF0-9\u0660-\u0669۝۞().,:;؟!«»\-]+)*)/g;

    if (isHtmlString) {
      let out = str;
      if (isKelasAtas) {
        out = out.replace(
          arabicRegex,
          '<span dir="rtl" lang="ar" style="font-family: \'Scheherazade New\', \'Amiri\', \'Traditional Arabic\', \'KFGQPC Uthmanic Script HAFS\', serif; font-size: 14pt; line-height: 1.9;">$1</span>'
        );
      }
      if (isMathSubject) {
        out = formatMathFractionHtml(out);
      }
      return out;
    }

    if (!isKelasAtas) {
      return renderMathTextNodes(str, 'txt');
    }

    const parts = str.split(arabicRegex);
    return parts.map((part, idx) => {
      if (idx % 2 === 1) {
        return (
          <span
            key={idx}
            dir="rtl"
            lang="ar"
            className="arabic-naskhi"
            style={{
              fontFamily: "'Scheherazade New', 'Amiri', 'Traditional Arabic', serif",
              fontSize: '14pt',
              lineHeight: '1.9'
            }}
          >
            {part}
          </span>
        );
      }
      return <React.Fragment key={idx}>{renderMathTextNodes(part, `seg-${idx}`)}</React.Fragment>;
    });
  };

  const handleTopikChange = (index, value) => {
    const newTopik = [...formData.topik];
    newTopik[index] = value;
    setFormData({ ...formData, topik: newTopik });
  };

  const addTopik = () => setFormData({ ...formData, topik: [...formData.topik, ''] });

  const removeTopik = (index) => {
    const newTopik = formData.topik.filter((_, i) => i !== index);
    setFormData({ ...formData, topik: newTopik.length ? newTopik : [''] });
  };

  // --- Handler Upload Materi Referensi (.txt, .pdf, .docx, gambar) ---
  const handleReferenceUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      showNotice("Ukuran file terlalu besar! Maksimal 10MB.");
      return;
    }

    const fileExt = file.name.split('.').pop().toLowerCase();

    if (file.type === 'text/plain' || ['txt', 'md', 'csv'].includes(fileExt)) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setReferenceMaterial(String(e.target?.result || ''));
        setReferenceFile({
          name: file.name,
          mimeType: 'text/plain',
          base64: null,
          size: (file.size / 1024).toFixed(1) + ' KB'
        });
        showNotice(`Materi "${file.name}" berhasil dimuat!`);
      };
      reader.readAsText(file);
    } else if (file.type === 'application/pdf' || file.type.startsWith('image/') || fileExt === 'pdf') {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = String(reader.result || '').split(',')[1] || '';
        setReferenceFile({
          name: file.name,
          mimeType: file.type || 'application/pdf',
          base64: base64String,
          size: (file.size / 1024).toFixed(1) + ' KB'
        });
        setReferenceMaterial('');
        showNotice(`Dokumen "${file.name}" siap dijadikan referensi soal!`);
      };
      reader.readAsDataURL(file);
    } else if (fileExt === 'docx') {
      try {
        showNotice("Mengekstrak teks dari dokumen Word...");
        if (!window.mammoth) {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js";
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
          });
        }
        const arrayBuffer = await file.arrayBuffer();
        const result = await window.mammoth.extractRawText({ arrayBuffer });
        setReferenceMaterial(result.value);
        setReferenceFile({
          name: file.name,
          mimeType: 'text/plain',
          base64: null,
          size: (file.size / 1024).toFixed(1) + ' KB'
        });
        showNotice(`Isi materi dari "${file.name}" berhasil diekstrak!`);
      } catch (err) {
        console.error(err);
        showNotice("Gagal membaca file .docx. Silakan simpan sebagai PDF atau TXT, atau copy-paste isinya.");
      }
    } else {
      showNotice("Format file belum didukung. Gunakan PDF, DOCX, TXT, atau Gambar materi.");
    }

    event.target.value = '';
  };

  const clearReference = () => {
    setReferenceMaterial('');
    setReferenceFile(null);
    showNotice("Materi referensi telah dihapus.");
  };

  // Helper pemangkas ruang kosong putih/transparan di bagian atas (dan bawah) gambar kop surat
  const trimKopImageWhitespace = (dataUrl, callback) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;

        let topTrim = 0;
        for (let y = 0; y < canvas.height; y++) {
          let hasContent = false;
          for (let x = 0; x < canvas.width; x++) {
            const idx = (y * canvas.width + x) * 4;
            const r = imgData[idx], g = imgData[idx + 1], b = imgData[idx + 2], a = imgData[idx + 3];
            if (a > 15 && (r < 250 || g < 250 || b < 250)) {
              hasContent = true;
              break;
            }
          }
          if (hasContent) {
            topTrim = y;
            break;
          }
        }

        let bottomTrim = canvas.height - 1;
        for (let y = canvas.height - 1; y >= topTrim; y--) {
          let hasContent = false;
          for (let x = 0; x < canvas.width; x++) {
            const idx = (y * canvas.width + x) * 4;
            const r = imgData[idx], g = imgData[idx + 1], b = imgData[idx + 2], a = imgData[idx + 3];
            if (a > 15 && (r < 250 || g < 250 || b < 250)) {
              hasContent = true;
              break;
            }
          }
          if (hasContent) {
            bottomTrim = y;
            break;
          }
        }

        const croppedHeight = Math.max(1, bottomTrim - topTrim + 1);
        const croppedCanvas = document.createElement('canvas');
        croppedCanvas.width = canvas.width;
        croppedCanvas.height = croppedHeight;
        const croppedCtx = croppedCanvas.getContext('2d');
        croppedCtx.drawImage(canvas, 0, topTrim, canvas.width, croppedHeight, 0, 0, canvas.width, croppedHeight);
        callback(croppedCanvas.toDataURL('image/png'));
      } catch (e) {
        callback(dataUrl);
      }
    };
    img.onerror = () => callback(dataUrl);
    img.src = dataUrl;
  };

  const handleKopUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      trimKopImageWhitespace(reader.result, (cleanedDataUrl) => {
        setKopImage(cleanedDataUrl);
        setShowKop(true);
        showNotice("Kop surat berhasil diunggah!");
      });
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const removeKopImage = () => {
    setKopImage(null);
    showNotice("Kop surat dihapus.");
  };

  // Helper normalisasi paket soal (terutama menyatukan soal menjodohkan + 1 jawaban pengecoh)
  const normalizeSoalPackage = (soalObj) => {
    if (!soalObj) {
      return {
        pilihan_ganda: [],
        pg_kompleks: [],
        menjodohkan: [],
        pengecoh_menjodohkan: '',
        menjodohkan_pilihan_kanan: [],
        pengecoh_huruf: '',
        isian: [],
        uraian: []
      };
    }

    const normalized = {
      pilihan_ganda: Array.isArray(soalObj.pilihan_ganda) ? soalObj.pilihan_ganda : [],
      pg_kompleks: Array.isArray(soalObj.pg_kompleks) ? soalObj.pg_kompleks : [],
      menjodohkan: [],
      pengecoh_menjodohkan: '',
      menjodohkan_pilihan_kanan: [],
      pengecoh_huruf: '',
      isian: Array.isArray(soalObj.isian) ? soalObj.isian : [],
      uraian: Array.isArray(soalObj.uraian) ? soalObj.uraian : []
    };

    const rawMenjodohkan = Array.isArray(soalObj.menjodohkan) ? soalObj.menjodohkan : [];
    if (rawMenjodohkan.length > 0) {
      const flatItems = [];
      let detectedPengecoh = soalObj.pengecoh_menjodohkan || soalObj.menjodohkan_pengecoh || '';

      rawMenjodohkan.forEach((item, idx) => {
        if (typeof item === 'string') {
          const parts = item.split(/[-:=→]/);
          flatItems.push({
            kiri: (parts[0] || `Pernyataan ${idx + 1}`).trim(),
            kanan: (parts[1] || `Jawaban ${idx + 1}`).trim(),
            pembahasan: ''
          });
        } else if (Array.isArray(item.pasangan) && !item.kiri) {
          // Kompatibilitas dengan format backup lama
          if (!detectedPengecoh && item.pengecoh) detectedPengecoh = item.pengecoh;
          item.pasangan.forEach((p, pIdx) => {
            flatItems.push({
              kiri: String(p.kiri || p.pernyataan || p.soal || `Pernyataan ${pIdx + 1}`).trim(),
              kanan: String(p.kanan || p.jawaban || p.pasangan || `Jawaban ${pIdx + 1}`).trim(),
              pembahasan: item.pembahasan || ''
            });
          });
        } else {
          if (!detectedPengecoh && item.pengecoh) detectedPengecoh = item.pengecoh;
          const teksKiri = item.kiri || item.pernyataan || item.soal || item.left || `Pernyataan ${idx + 1}`;
          const teksKanan = item.kanan || item.jawaban_teks || item.pasangan || item.jawaban || item.right || `Pasangan ${idx + 1}`;
          flatItems.push({
            kiri: String(teksKiri).trim(),
            kanan: String(teksKanan).trim(),
            pembahasan: item.pembahasan || '',
            gambar: item.gambar || null
          });
        }
      });

      const pengecohText = String(detectedPengecoh || 'Bukan jawaban yang sesuai').trim();
      normalized.pengecoh_menjodohkan = pengecohText;

      // Gabungkan seluruh jawaban kanan (N) + 1 jawaban pengecoh = N + 1 pilihan kanan
      const poolEntries = flatItems.map((it, idx) => ({
        text: it.kanan,
        ownerIdx: idx,
        isPengecoh: false
      }));
      poolEntries.push({
        text: pengecohText,
        ownerIdx: -1,
        isPengecoh: true
      });

      // Acak urutan pilihan kanan menggunakan Fisher-Yates
      for (let i = poolEntries.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [poolEntries[i], poolEntries[j]] = [poolEntries[j], poolEntries[i]];
      }

      normalized.menjodohkan_pilihan_kanan = poolEntries.map(e => e.text);

      const pengecohPos = poolEntries.findIndex(e => e.isPengecoh);
      normalized.pengecoh_huruf = pengecohPos >= 0 ? String.fromCharCode(65 + pengecohPos) : '';

      normalized.menjodohkan = flatItems.map((it, idx) => {
        const pos = poolEntries.findIndex(e => e.ownerIdx === idx);
        const huruf = pos >= 0 ? String.fromCharCode(65 + pos) : String.fromCharCode(65 + idx);
        return {
          ...it,
          soal: it.kiri,
          jawaban: huruf,
          kunci_pasangan: `${huruf} (${it.kanan})`
        };
      });
    }

    return normalized;
  };

  const generateWithRetry = async (payload: { contents: Array<{ parts: unknown[] }>; generationConfig?: { responseMimeType?: string } }, retries = 3) => {
    const delays = [1500, 3000, 5000];
    const parts = payload?.contents?.[0]?.parts || [];
    const responseMimeType = payload?.generationConfig?.responseMimeType;
    for (let i = 0; i < retries; i++) {
      try {
        const res = await fetch('/api/gemini/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parts, responseMimeType })
        });
        const contentType = res.headers.get('content-type') || '';
        const data = contentType.includes('application/json')
          ? await res.json().catch(() => null)
          : null;

        if (!res.ok) {
          const errMsg = data?.error || `Gagal menghubungi server AI (Status: ${res.status}).`;
          const err = new Error(errMsg) as Error & { noRetry?: boolean };
          if (res.status === 400 || res.status === 401 || res.status === 403) {
            err.noRetry = true;
          }
          throw err;
        }

        const text = typeof data?.text === 'string' ? data.text.trim() : '';
        if (!text) {
          throw new Error('Server mengembalikan respon AI kosong. Mencoba ulang...');
        }

        return {
          candidates: [
            {
              content: {
                parts: [{ text }]
              }
            }
          ]
        };
      } catch (err) {
        const noRetry = Boolean((err as { noRetry?: boolean })?.noRetry);
        if (noRetry || i === retries - 1) throw err;
        await new Promise(resolve => setTimeout(resolve, delays[i]));
      }
    }
    throw new Error('Gagal mendapatkan respon dari server AI.');
  };

  // Ringkasan singkat soal yang sudah dibuat agar Paket B & C dijamin berbeda
  const summarizeSoalForUniqueness = (soalObj, label) => {
    if (!soalObj) return '';
    const lines = [`[RINGKASAN SOAL PAKET ${label} - JANGAN DIULANG/DISAMAKAN]`];
    ['pilihan_ganda', 'pg_kompleks', 'menjodohkan', 'isian', 'uraian'].forEach(cat => {
      (soalObj[cat] || []).forEach((q, idx) => {
        const preview = String(q.kiri || q.soal || '').slice(0, 140);
        lines.push(`- ${cat}#${idx + 1}: ${preview}...`);
      });
    });
    return lines.join('\n');
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();

    const totalSoal = formData.pg + formData.pg_kompleks + formData.menjodohkan + formData.isian + formData.uraian;
    if (totalSoal === 0) {
      setError("Mohon isi minimal 1 jumlah soal pada salah satu bentuk soal.");
      return;
    }

    const activeTopiks = formData.topik.map(t => t.trim()).filter(Boolean);
    const daftarSubMateri = activeTopiks.length > 0 ? activeTopiks : ['Materi Sesuai Referensi'];
    const jumlahSubMateri = daftarSubMateri.length;

    setIsLoading(true);
    setLoadingStep('Tahap 1/3: Menyusun Materi Pembelajaran Lengkap, 1 Kisi-Kisi & Paket Soal A...');
    setError(null);
    setResultData(null);
    setActivePaket('A');
    setGeneratedImages({});
    setLoadingImages({});
    setImageErrors({});
    setEditingQuestion(null);

    const hasTextReference = useReference && referenceMaterial.trim() !== '';
    const hasFileReference = useReference && referenceFile && referenceFile.base64;

    const commonRules = `
- Gunakan bahasa yang sesuai dengan perkembangan kognitif siswa kelas ${formData.kelas} SD.
- WAJIB awali soal (terutama Pilihan Ganda, Isian, dan Uraian) dengan STIMULUS berupa cerita narasi/kasus kontekstual yang dekat dengan kehidupan anak SD.
- UTAMAKAN menggunakan nama sekolah **${formData.sekolah || 'Sekolah Dasar'}** jika cerita/stimulus soal berlatar kejadian di sekolah.
- Gunakan nama-nama tokoh (guru maupun siswa) serta nama tempat/lokasi secara umum di Indonesia yang bervariasi, edukatif, dan relevan.
- Sertakan kunci jawaban dan pembahasan yang jelas pada setiap soal.
- KHUSUS Soal Menjodohkan (JIKA jumlah soal menjodohkan > 0): Seluruh ${formData.menjodohkan} nomor soal menjodohkan WAJIB digabung menjadi SATU kelompok utuh yang tidak terpisah. Array "menjodohkan" WAJIB berisi TEPAT ${formData.menjodohkan} objek, di mana setiap objek mewakili 1 nomor soal dengan properti "kiri" (pernyataan singkat/kata kunci di lajur kiri), "kanan" (jawaban pasangan yang tepat di lajur kanan), dan "pembahasan". WAJIB sertakan TEPAT 1 properti "pengecoh_menjodohkan" (string) berisi 1 pilihan jawaban pengecoh yang relevan dengan materi tetapi TIDAK berpasangan dengan pernyataan mana pun. Pastikan seluruh ${formData.menjodohkan} teks "kanan" dan 1 "pengecoh_menjodohkan" semuanya berbeda/unik sehingga total pilihan jawaban di sebelah kanan berjumlah ${formData.menjodohkan + 1}.
- JIKA RELEVAN, sertakan deskripsi gambar pada soal dalam bahasa Indonesia dan "prompt_image" DALAM BAHASA INGGRIS. Tambahkan instruksi "Style: Black and white sketch, line art" di prompt_image. Jika soal tidak memerlukan gambar, kosongkan objek gambar ({}).
${isKelasAtas ? `- KHUSUS KELAS ${formData.kelas} (KELAS ATAS): Jika materi atau soal memuat bacaan Arab, hadis, doa, atau ayat Al-Qur'an, WAJIB menuliskannya menggunakan huruf Arab asli berharakat lengkap (bukan tulisan latinnya saja).` : ''}
${isMathSubject ? `- KHUSUS MATA PELAJARAN MATEMATIKA: Untuk setiap bilangan pecahan biasa maupun pecahan campuran, tuliskan dalam format angka pembilang/penyebut yang jelas (contoh: 1/2, 3/4, 2 1/5) agar dirender menjadi pecahan bertingkat horizontal sempurna, dan jangan gunakan tanda titik dua sebagai pembagi pecahan.` : ''}
`;

    // =========================================================================
    // TAHAP 1: MATERI LENGKAP (SESUAI JUMLAH SUB MATERI) + 1 KISI-KISI + PAKET A
    // =========================================================================
    const promptStep1 = `Kamu adalah AI pembuat bahan ajar dan soal profesional untuk jenjang pendidikan Indonesia berbasis Kurikulum Merdeka.
Tugas Tahap 1: Buatkan:
1) MATERI PEMBELAJARAN YANG SANGAT DETAIL, LENGKAP, DAN TERSTRUKTUR.
2) 1 KISI-KISI SOAL yang berlaku untuk 3 paket soal (Paket A, B, dan C).
3) PAKET SOAL A berdasarkan kisi-kisi tersebut.

[IDENTITAS]
- Nama Guru: ${formData.nama_guru || 'Guru Mata Pelajaran'}
- Nama Sekolah: ${formData.sekolah || 'Sekolah Dasar'}
- No WhatsApp Guru: ${formData.no_wa || ''}
- Jenjang: ${formData.jenjang}
- Fase: ${formData.fase}
- Kelas: ${formData.kelas}
- Mata Pelajaran: ${formData.mapel}
- Daftar Sub Materi (${jumlahSubMateri} Sub Materi):
${daftarSubMateri.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}
- Semester: ${formData.semester}
- Tahun Ajaran: ${formData.tahun_ajaran}
- Tanggal: ${formData.tanggal}
- Jenis Asesmen: ${formData.jenis_asesmen}

[PARAMETER SOAL]
- Level Kognitif: ${formData.level_kognitif}
- Jumlah Soal Pilihan Ganda: ${formData.pg}
- Jumlah Soal PG Kompleks: ${formData.pg_kompleks}
- Jumlah Soal Menjodohkan: ${formData.menjodohkan}
- Jumlah Soal Isian Singkat: ${formData.isian}
- Jumlah Soal Uraian: ${formData.uraian}

${hasTextReference ? `[MATERI REFERENSI UTAMA]\nBerikut adalah teks materi yang diunggah/dilampirkan oleh guru. Kamu WAJIB menyusun materi dan instrumen soal berdasarkan fakta dan informasi yang terdapat dalam materi referensi di bawah ini:\n\n"""\n${referenceMaterial}\n"""\n` : ''}
${hasFileReference ? `[MATERI REFERENSI DOKUMEN]\nGuru telah melampirkan dokumen/gambar materi pembelajaran. Kamu WAJIB membaca dokumen terlampir dan menyusun materi serta instrumen soal berdasarkan isi materi di dalam dokumen tersebut.\n` : ''}

[ATURAN KETAT MATERI PEMBELAJARAN]
- Jumlah item di dalam array "materi_pembelajaran.sub_materi" WAJIB TEPAT ${jumlahSubMateri} buah, berurutan 1-per-1 sesuai daftar sub materi di atas! JANGAN menambah atau mengurangi jumlah sub materi.
- Setiap sub materi WAJIB disusun SEDETAIL, SELENGKAP, dan SETERSTRUKTUR mungkin namun TIDAK BOLEH keluar topik dari sub materi, kisi-kisi, dan soal.
- Setiap objek sub materi WAJIB memuat:
  1. "sub_judul": judul sub materi sesuai input guru.
  2. "penjelasan_konsep": uraian konsep yang sangat lengkap dan mendalam (minimal 2-3 paragraf utuh, jelas, komunikatif untuk kelas ${formData.kelas}).
  3. "uraian_rinci": array berisi 2 hingga 4 bagian terstruktur (misalnya: Pengertian/Makna, Ciri/Unsur/Langkah/Aturan, Tata Cara/Penerapan) dengan format { "judul_bagian": "...", "isi": "..." } yang mendalam dan langsung mendukung indikator kisi-kisi.
  4. "contoh_konkret": array berisi 2 hingga 3 contoh nyata / contoh kasus / contoh penerapan sehari-hari yang sesuai dengan materi dan soal.
  5. "poin_penting": array berisi 3 hingga 5 poin kunci ringkas yang wajib dikuasai siswa sesuai indikator kisi-kisi.
  6. "gambar": deskripsi gambar ilustrasi edukatif dalam bahasa Indonesia dan "prompt_image" dalam bahasa Inggris ("Style: Black and white sketch, line art").

[ATURAN KISI-KISI & PAKET SOAL A]
- WAJIB buatkan 1 Kisi-Kisi ("kisi_kisi") yang merepresentasikan setiap soal secara berurutan (total ${totalSoal} nomor), mencakup seluruh ${jumlahSubMateri} sub materi secara proporsional.
- Buat PAKET SOAL A ("soal_paket_a") yang 100% sesuai nomor, indikator, level kognitif, dan bentuk soal pada kisi-kisi.
${commonRules}

[FORMAT OUTPUT]
WAJIB format JSON valid berikut. Jangan tambahkan markdown \`\`\`json.
{
  "identitas": { "nama_guru": "${formData.nama_guru}", "sekolah": "${formData.sekolah}", "no_wa": "${formData.no_wa}", "kelas": "${formData.kelas}", "mapel": "${formData.mapel}", "semester": "${formData.semester}", "tahun": "${formData.tahun_ajaran}", "tanggal": "${formData.tanggal}", "jenis_asesmen": "${formData.jenis_asesmen}" },
  "materi_pembelajaran": {
    "judul": "...",
    "pengantar": "...",
    "sub_materi": [
      {
        "sub_judul": "...",
        "penjelasan_konsep": "...",
        "uraian_rinci": [
          { "judul_bagian": "...", "isi": "..." }
        ],
        "contoh_konkret": ["...", "..."],
        "poin_penting": ["...", "..."],
        "gambar": { "deskripsi": "...", "prompt_image": "..." }
      }
    ],
    "rangkuman": "..."
  },
  "kisi_kisi": [{"no": 1, "materi": "...", "indikator": "...", "level_kognitif": "C3", "bentuk_soal": "Pilihan Ganda"}],
  "soal_paket_a": {
    "pilihan_ganda": [{"soal": "...", "opsi": {"A": "...", "B": "...", "C": "...", "D": "..."}, "jawaban": "A", "pembahasan": "...", "gambar": { "deskripsi": "...", "prompt_image": "..." }}],
    "pg_kompleks": [{"soal": "...", "opsi": ["...", "..."], "jawaban": ["..."], "pembahasan": "...", "gambar": {}}],
    "menjodohkan": [{"kiri": "Nama nabi pertama", "kanan": "Adam AS", "pembahasan": "..."}],
    "pengecoh_menjodohkan": "Haram",
    "isian": [{"soal": "...", "jawaban": "...", "pembahasan": "..."}],
    "uraian": [{"soal": "...", "jawaban": "...", "pembahasan": "..."}]
  }
}`;

    const parseAiJson = (raw: string) => {
      const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      return JSON.parse(cleaned);
    };

    const buildParts = (text: string) => {
      const p: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [{ text }];
      if (hasFileReference) {
        p.push({
          inlineData: {
            mimeType: referenceFile.mimeType,
            data: referenceFile.base64
          }
        });
      }
      return p;
    };

    try {
      // --- EKSEKUSI TAHAP 1 ---
      const res1 = await generateWithRetry({
        contents: [{ parts: buildParts(promptStep1) }],
        generationConfig: { responseMimeType: "application/json" }
      });
      const text1 = res1.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text1) throw new Error("Respon AI Tahap 1 kosong.");
      const parsed1 = parseAiJson(text1);

      const kisiKisiFinal = Array.isArray(parsed1.kisi_kisi) ? parsed1.kisi_kisi : [];
      const paketA = normalizeSoalPackage(parsed1.soal_paket_a || parsed1.soal);

      // Helper pembuat prompt Paket B dan Paket C menggunakan Kisi-Kisi yang SAMA PERSIS
      const createVariantPrompt = (paketLabel, existingSummaries) => `Kamu adalah AI pembuat soal profesional Kurikulum Merdeka SD.
Tugas: Buatkan **PAKET SOAL ${paketLabel}** yang **100% BERBEDA** (berbeda cerita/stimulus, berbeda tokoh, berbeda angka/kasus, berbeda kalimat pertanyaan, dan berbeda variasi opsi jawaban) dari paket sebelumnya, NAMUN WAJIB mengacu secara ketat pada **KISI-KISI YANG SAMA** di bawah ini!

[IDENTITAS]
- Sekolah: ${formData.sekolah || 'Sekolah Dasar'}
- Kelas / Fase: Kelas ${formData.kelas} / Fase ${formData.fase}
- Mata Pelajaran: ${formData.mapel}
- Sub Materi: ${daftarSubMateri.join('; ')}
- Level Kognitif: ${formData.level_kognitif}

[JUMLAH SOAL WAJIB]
- Pilihan Ganda: ${formData.pg}
- PG Kompleks: ${formData.pg_kompleks}
- Menjodohkan: ${formData.menjodohkan}
- Isian Singkat: ${formData.isian}
- Uraian: ${formData.uraian}

[KISI-KISI ACUAN WAJIB (SAMA UNTUK SEMUA PAKET)]
${JSON.stringify(kisiKisiFinal, null, 2)}

${hasTextReference ? `[MATERI REFERENSI UTAMA]\n"""\n${referenceMaterial}\n"""\n` : ''}

[SOAL PAKET SEBELUMNYA - WAJIB BERBEDA TOTAL DARI INI]
${existingSummaries}

[ATURAN WAJIB PAKET ${paketLabel}]
- Setiap nomor soal WAJIB mengukur indikator dan level kognitif yang SAMA dengan nomor tersebut pada KISI-KISI di atas.
- DILARANG MENYALIN atau sekadar memparafrase ringan soal paket sebelumnya! Buat skenario, cerita, angka, tokoh, dan redaksi yang benar-benar baru namun setara tingkat kesulitannya.
${commonRules}

[FORMAT OUTPUT]
WAJIB format JSON valid berikut (tanpa markdown \`\`\`json):
{
  "soal": {
    "pilihan_ganda": [{"soal": "...", "opsi": {"A": "...", "B": "...", "C": "...", "D": "..."}, "jawaban": "A", "pembahasan": "...", "gambar": { "deskripsi": "...", "prompt_image": "..." }}],
    "pg_kompleks": [{"soal": "...", "opsi": ["...", "..."], "jawaban": ["..."], "pembahasan": "...", "gambar": {}}],
    "menjodohkan": [{"kiri": "Nama nabi pertama", "kanan": "Adam AS", "pembahasan": "..."}],
    "pengecoh_menjodohkan": "Haram",
    "isian": [{"soal": "...", "jawaban": "...", "pembahasan": "..."}],
    "uraian": [{"soal": "...", "jawaban": "...", "pembahasan": "..."}]
  }
}`;

      // --- EKSEKUSI TAHAP 2: PAKET B ---
      setLoadingStep('Tahap 2/3: Menyusun Paket Soal B (Soal Berbeda, Kisi-Kisi Sama)...');
      const promptStep2 = createVariantPrompt('B', summarizeSoalForUniqueness(paketA, 'A'));
      const res2 = await generateWithRetry({
        contents: [{ parts: buildParts(promptStep2) }],
        generationConfig: { responseMimeType: "application/json" }
      });
      const text2 = res2.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text2) throw new Error("Respon AI Tahap 2 (Paket B) kosong.");
      const parsed2 = parseAiJson(text2);
      const paketB = normalizeSoalPackage(parsed2.soal || parsed2);

      // --- EKSEKUSI TAHAP 3: PAKET C ---
      setLoadingStep('Tahap 3/3: Menyusun Paket Soal C (Soal Berbeda, Kisi-Kisi Sama)...');
      const promptStep3 = createVariantPrompt(
        'C',
        `${summarizeSoalForUniqueness(paketA, 'A')}\n\n${summarizeSoalForUniqueness(paketB, 'B')}`
      );
      const res3 = await generateWithRetry({
        contents: [{ parts: buildParts(promptStep3) }],
        generationConfig: { responseMimeType: "application/json" }
      });
      const text3 = res3.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text3) throw new Error("Respon AI Tahap 3 (Paket C) kosong.");
      const parsed3 = parseAiJson(text3);
      const paketC = normalizeSoalPackage(parsed3.soal || parsed3);

      const finalResult = {
        identitas: parsed1.identitas || {
          nama_guru: formData.nama_guru,
          sekolah: formData.sekolah,
          no_wa: formData.no_wa,
          kelas: formData.kelas,
          mapel: formData.mapel,
          semester: formData.semester,
          tahun: formData.tahun_ajaran,
          tanggal: formData.tanggal,
          jenis_asesmen: formData.jenis_asesmen
        },
        materi_pembelajaran: parsed1.materi_pembelajaran,
        kisi_kisi: kisiKisiFinal,
        paket_soal: {
          A: paketA,
          B: paketB,
          C: paketC
        }
      };

      setResultData(finalResult);
      showNotice("Materi lengkap, 1 Kisi-Kisi & 3 Paket Soal (A, B, C) berhasil dibuat!");
      setTimeout(() => {
        document.getElementById('hasil-generate')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);

      // Generate gambar secara bertahap di latar belakang (Materi + Paket A, B, C)
      setTimeout(async () => {
        const imageTasks = [];

        if (finalResult.materi_pembelajaran?.sub_materi) {
          finalResult.materi_pembelajaran.sub_materi.forEach((sub, idx) => {
            if (sub.gambar && (sub.gambar.prompt_image || sub.gambar.deskripsi)) {
              imageTasks.push({
                paketKey: 'MATERI',
                category: 'materi',
                index: idx,
                prompt: sub.gambar.prompt_image || sub.gambar.deskripsi
              });
            }
          });
        }

        const categories = ['pilihan_ganda', 'pg_kompleks', 'menjodohkan', 'isian', 'uraian'];
        PAKET_LIST.forEach(pKey => {
          const pSoal = finalResult.paket_soal[pKey];
          categories.forEach(category => {
            if (pSoal?.[category]) {
              pSoal[category].forEach((item, index) => {
                if (item.gambar && (item.gambar.prompt_image || item.gambar.deskripsi)) {
                  imageTasks.push({
                    paketKey: pKey,
                    category,
                    index,
                    prompt: item.gambar.prompt_image || item.gambar.deskripsi
                  });
                }
              });
            }
          });
        });

        for (const task of imageTasks) {
          await handleGenerateImage(task.category, task.index, task.prompt, task.paketKey);
          await new Promise(res => setTimeout(res, 500));
        }
      }, 300);

    } catch (err) {
      console.error(err);
      setError(err.message || "Terjadi kesalahan saat memproses data. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
      setLoadingStep('');
    }
  };

  const removeImageFromQuestion = (category, index, paketKey = activePaket) => {
    if (!resultData) return;
    const newData = JSON.parse(JSON.stringify(resultData));
    if (category === 'materi' && newData.materi_pembelajaran?.sub_materi?.[index]) {
      newData.materi_pembelajaran.sub_materi[index].gambar = null;
    } else if (newData.paket_soal?.[paketKey]?.[category]?.[index]) {
      newData.paket_soal[paketKey][category][index].gambar = null;
    } else if (newData.soal?.[category]?.[index]) {
      newData.soal[category][index].gambar = null;
    }
    setResultData(newData);
  };

  const startEdit = (category, index, item) => setEditingQuestion({
    paket: activePaket,
    category,
    index,
    data: JSON.parse(JSON.stringify(item))
  });

  const handleEditChange = (field, value, optionKey = null, arrayIndex = null) => {
    setEditingQuestion(prev => {
      if (!prev) return prev;
      const newData = { ...prev.data };
      if (field === 'opsi' && optionKey !== null) {
        newData.opsi[optionKey] = value;
      } else if (field === 'opsi_pgk' && arrayIndex !== null) {
        newData.opsi[arrayIndex] = value;
      } else if (field === 'jodoh_kiri' && arrayIndex !== null) {
        newData.items[arrayIndex] = { ...newData.items[arrayIndex], kiri: value, soal: value };
      } else if (field === 'jodoh_kanan' && arrayIndex !== null) {
        newData.items[arrayIndex] = { ...newData.items[arrayIndex], kanan: value };
      } else if (field === 'jodoh_pembahasan' && arrayIndex !== null) {
        newData.items[arrayIndex] = { ...newData.items[arrayIndex], pembahasan: value };
      } else if (field === 'jodoh_pengecoh') {
        newData.pengecoh = value;
      } else {
        newData[field] = value;
      }
      return { ...prev, data: newData };
    });
  };

  const saveEdit = () => {
    if (!editingQuestion || !resultData) return;
    const newData = JSON.parse(JSON.stringify(resultData));
    const targetPaket = editingQuestion.paket || activePaket;
    const targetSoal = newData.paket_soal?.[targetPaket] || newData.soal;

    if (targetSoal) {
      if (editingQuestion.category === 'menjodohkan') {
        const updatedPaket = normalizeSoalPackage({
          ...targetSoal,
          menjodohkan: editingQuestion.data.items,
          pengecoh_menjodohkan: editingQuestion.data.pengecoh
        });
        if (newData.paket_soal?.[targetPaket]) {
          newData.paket_soal[targetPaket] = updatedPaket;
        } else {
          newData.soal = updatedPaket;
        }
      } else if (targetSoal[editingQuestion.category]) {
        targetSoal[editingQuestion.category][editingQuestion.index] = editingQuestion.data;
      }
    }

    setResultData(newData);
    setEditingQuestion(null);
    showNotice(`Perubahan soal Paket ${targetPaket} berhasil disimpan.`);
  };
  const cancelEdit = () => setEditingQuestion(null);

  const handleGenerateImage = async (category, index, prompt, paketKey = activePaket) => {
    const key = getImageKey(category, index, paketKey);
    setLoadingImages(prev => ({ ...prev, [key]: true }));
    setImageErrors(prev => ({ ...prev, [key]: null }));
    if (!prompt) {
      setLoadingImages(prev => ({ ...prev, [key]: false }));
      return;
    }

    const finalPrompt =
      prompt +
      ". Style: Clean black and white educational worksheet illustration, clear line art, white background, monochrome, easy for elementary school students to understand. Any labels or text inside the image must be in Indonesian.";

    const delays = [1000, 2000, 4000, 8000];
    const maxRetries = 4;

    try {
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          const res = await fetch('/api/gemini/generate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: finalPrompt })
          });

          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.error || `HTTP ${res.status}`);
          }

          if (data?.dataUrl) {
            setGeneratedImages(prev => ({
              ...prev,
              [key]: data.dataUrl
            }));
            return;
          } else {
            throw new Error("Data gambar kosong dari server");
          }
        } catch (err) {
          if (attempt === maxRetries - 1) throw err;
          await new Promise(resolve => setTimeout(resolve, delays[attempt]));
        }
      }
    } catch (err) {
      setImageErrors(prev => ({
        ...prev,
        [key]: "Gambar gagal dimuat. Klik 'Generate Gambar AI' untuk mencoba lagi."
      }));
    } finally {
      setLoadingImages(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleImageUpload = (category, index, event, paketKey = activePaket) => {
    const file = event.target.files[0];
    if (!file) return;
    const key = getImageKey(category, index, paketKey);
    const reader = new FileReader();
    reader.onloadend = () => {
      setImageErrors(prev => ({ ...prev, [key]: null }));
      setGeneratedImages(prev => ({ ...prev, [key]: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const scrollToSection = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  // Helper format teks footer kiri: NAMA ASESMEN_Mata Pelajaran_Kelas X_Paket Y
  const getSoalFooterText = (paketKey = activePaket) => {
    const id = resultData?.identitas || {};
    const namaAsesmen = (id.jenis_asesmen || formData.jenis_asesmen || 'ASESMEN').toUpperCase();
    const mapelName = id.mapel || formData.mapel || '';
    const kelasName = id.kelas || formData.kelas || '';
    return `${namaAsesmen}_${mapelName}_Kelas ${kelasName}_Paket ${paketKey}`;
  };

  // Helper ubah bobot skor per bentuk soal
  const handleWeightChange = (categoryKey, value) => {
    const parsed = Math.max(1, parseInt(value, 10) || 1);
    setScoringWeights(prev => ({ ...prev, [categoryKey]: parsed }));
  };

  // Helper hitung rekapitulasi Pedoman Penskoran yang relevan dengan soal aktif
  const getScoringSummary = (soalObj) => {
    const defs = [
      { key: 'pilihan_ganda', romawi: 'I', label: 'Pilihan Ganda' },
      { key: 'pg_kompleks', romawi: 'II', label: 'Pilihan Ganda Kompleks' },
      { key: 'menjodohkan', romawi: 'III', label: 'Menjodohkan' },
      { key: 'isian', romawi: 'IV', label: 'Isian Singkat' },
      { key: 'uraian', romawi: 'V', label: 'Uraian' }
    ];

    let noCursor = 1;
    const rows = [];
    let totalSoal = 0;
    let totalMaxScore = 0;

    defs.forEach(def => {
      const list = soalObj?.[def.key] || [];
      if (list.length > 0) {
        const startNo = noCursor;
        const endNo = noCursor + list.length - 1;
        noCursor = endNo + 1;
        const weight = scoringWeights[def.key] || 1;
        const maxScore = list.length * weight;
        totalSoal += list.length;
        totalMaxScore += maxScore;
        rows.push({
          ...def,
          count: list.length,
          range: startNo === endNo ? `${startNo}` : `${startNo} – ${endNo}`,
          weight,
          maxScore
        });
      }
    });

    return { rows, totalSoal, totalMaxScore };
  };

  // Helper detail kriteria rubrik penskoran sesuai bentuk soal
  const getRubrikCriteria = (categoryKey, weight) => {
    if (categoryKey === 'pilihan_ganda') {
      return [
        { skor: weight, ket: 'Peserta didik memilih 1 opsi jawaban yang tepat sesuai kunci jawaban.' },
        { skor: 0, ket: 'Peserta didik memilih jawaban yang salah, memilih lebih dari satu opsi, atau tidak menjawab.' }
      ];
    }
    if (categoryKey === 'pg_kompleks') {
      const partial = Math.max(1, Math.floor(weight / 2));
      return [
        { skor: weight, ket: 'Peserta didik memilih seluruh pernyataan benar secara tepat tanpa memilih pernyataan pengecoh.' },
        { skor: partial, ket: 'Peserta didik memilih sebagian pernyataan benar atau terdapat 1 kekeliruan pilihan.' },
        { skor: 0, ket: 'Seluruh pilihan salah atau tidak menjawab.' }
      ];
    }
    if (categoryKey === 'menjodohkan') {
      return [
        { skor: weight, ket: 'Peserta didik menghubungkan pernyataan pada lajur kiri dengan pasangan jawaban yang tepat pada lajur kanan (tidak terkecoh oleh jawaban pengecoh).' },
        { skor: 0, ket: 'Pasangan jawaban tidak tepat, memilih jawaban pengecoh, atau tidak menjawab.' }
      ];
    }
    if (categoryKey === 'isian') {
      const partial = Math.max(1, Math.floor(weight / 2));
      return [
        { skor: weight, ket: 'Jawaban singkat tepat, jelas, dan sesuai konsep pada kunci jawaban.' },
        { skor: partial, ket: 'Jawaban mendekati benar namun kurang lengkap atau terdapat sedikit kekeliruan penulisan konsep.' },
        { skor: 0, ket: 'Jawaban salah atau tidak menjawab.' }
      ];
    }
    // Uraian / Essay (Rubrik Analitik)
    const s3 = Math.max(1, Math.round(weight * 0.75));
    const s2 = Math.max(1, Math.round(weight * 0.5));
    const s1 = Math.max(1, Math.round(weight * 0.25));
    return [
      { skor: weight, ket: 'Uraian jawaban sangat lengkap, runtut, benar sesuai konsep, serta menyertakan alasan/langkah yang tepat.' },
      { skor: s3, ket: 'Uraian jawaban benar dan cukup lengkap, namun penjelasan/langkah masih kurang mendalam.' },
      { skor: s2, ket: 'Uraian jawaban hanya memuat sebagian konsep yang benar atau kurang runtut.' },
      { skor: s1, ket: 'Jawaban kurang tepat namun menunjukkan usaha memahami pertanyaan.' },
      { skor: 0, ket: 'Tidak menjawab atau jawaban sama sekali tidak relevan.' }
    ];
  };

  const handlePrint = () => {
    const printContentElement = document.getElementById('print-area');
    if (!printContentElement) return;

    const pageSize = formData.ukuran_kertas === 'F4' ? '21.5cm 33cm' : 'A4';
    const footerLeftSafe = getSoalFooterText(activePaket).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const printHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Cetak Soal Paket ${activePaket}</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Scheherazade+New:wght@400;700&display=swap" rel="stylesheet"><script src="https://cdn.tailwindcss.com"></script><style>@page { size: ${pageSize}; margin: 0.8cm 1.5cm 1.9cm 1.5cm; @bottom-left { content: "${footerLeftSafe}"; font-family: Arial, Helvetica, sans-serif; font-size: 9pt; color: #334155; border-top: 0.75pt solid #94a3b8; padding-top: 4pt; vertical-align: top; } @bottom-right { content: "Halaman " counter(page); font-family: Arial, Helvetica, sans-serif; font-size: 9pt; color: #334155; border-top: 0.75pt solid #94a3b8; padding-top: 4pt; vertical-align: top; } } * { box-sizing: border-box; } html, body { font-family: Arial, Helvetica, sans-serif; color: black; background: white; font-size: ${soalFontSize}; line-height: 1.45; margin: 0 !important; padding: 0 !important; } .arabic-naskhi { font-family: 'Scheherazade New', 'Amiri', 'Traditional Arabic', serif !important; font-size: 14pt !important; line-height: 1.9 !important; direction: rtl; unicode-bidi: isolate; } #print-area, #print-area > section:first-child, .kop-header-wrap, .kop-img-box, .kop-img-box img { margin-top: 0 !important; padding-top: 0 !important; } .kop-img-box img { max-height: 3.2cm; width: 100%; object-fit: contain; display: block; } .print-hidden { display: none !important; } .break-before-page { break-before: page; page-break-before: always; padding-top: 0 !important; margin-top: 0 !important; } .no-break, tr, .question-block { break-inside: avoid !important; page-break-inside: avoid !important; } table { width: 100%; border-collapse: collapse; } thead { display: table-header-group; } th, td { border: 1px solid black; padding: 6px; } td.no-border-cell, th.no-border-cell { border: none !important; background: transparent !important; }</style></head><body><div id="print-area">${printContentElement.innerHTML}</div><script>window.onload = function(){ setTimeout(function(){ window.focus(); window.print(); }, 800); };</script></body></html>`;

    // Gunakan iframe tersembunyi untuk mencetak agar bekerja lancar di semua browser & pratinjau
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(printHtml);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (iframe.parentNode) document.body.removeChild(iframe);
        }, 2000);
      }, 1000);
    } else {
      showNotice("Gagal menyiapkan dokumen cetak.");
    }
  };

  // --- Backup & Restore Logic ---
  const handleBackup = () => {
    const backupData = {
      formData,
      resultData,
      activePaket,
      scoringWeights,
      kopImage,
      showKop,
      generatedImages,
      useReference,
      referenceMode,
      referenceMaterial,
      referenceFile
    };
    const jsonString = JSON.stringify(backupData);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Backup_3Paket_Soal_${formData.mapel}_Kelas_${formData.kelas}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice("File backup berhasil diunduh!");
  };

  const handleRestore = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(String(e.target?.result || '{}'));
        if (data.formData) setFormData(data.formData);
        if (data.resultData !== undefined) setResultData(data.resultData);
        if (data.activePaket) setActivePaket(data.activePaket);
        if (data.scoringWeights) setScoringWeights(data.scoringWeights);
        if (data.kopImage !== undefined) {
          if (data.kopImage) {
            trimKopImageWhitespace(data.kopImage, (cleanKop) => setKopImage(cleanKop));
          } else {
            setKopImage(null);
          }
        }
        if (data.showKop !== undefined) setShowKop(data.showKop);
        if (data.generatedImages !== undefined) setGeneratedImages(data.generatedImages);
        if (data.useReference !== undefined) setUseReference(data.useReference);
        if (data.referenceMode !== undefined) setReferenceMode(data.referenceMode);
        if (data.referenceMaterial !== undefined) setReferenceMaterial(data.referenceMaterial);
        if (data.referenceFile !== undefined) setReferenceFile(data.referenceFile);
        
        showNotice("Data backup berhasil dimuat!");
      } catch (error) {
        showNotice("Gagal memuat file! Pastikan file Backup JSON valid.");
        console.error(error);
      }
    };
    reader.readAsText(file);
    event.target.value = ''; 
  };

  // --- Helper: Render Header Identitas Sekolah (Kop) untuk Word ---
  const getWordHeader = (title, identitas, isSoal = false, paketLabel = '') => {
    let html = '';
    if (showKop && kopImage) {
      html += `<div style="text-align: center; border-bottom: 2px solid black; padding-top: 0pt; padding-bottom: 4pt; margin-top: 0pt; margin-bottom: 10pt; line-height: 1;"><img src="${kopImage}" style="width: 100%; height: auto; display: block; margin: 0 auto; vertical-align: top;" /></div>`;
    }
    
    if (isSoal) {
      html += `<div style="text-align: center; font-weight: bold; margin-bottom: 18px; font-family: Arial, Helvetica, sans-serif;">`;
      html += `<div style="font-size: 14pt; text-transform: uppercase;">${(identitas.jenis_asesmen || 'PENILAIAN').toUpperCase()}</div>`;
      html += `<div style="font-size: 12pt; text-transform: uppercase;">TAHUN PELAJARAN ${identitas.tahun}</div>`;
      html += `</div>`;
      
      html += `
        <table style="border: none; margin-bottom: 20px; width: 100%; font-family: Arial, Helvetica, sans-serif; font-size: ${soalFontSize}; font-weight: bold;">
          <tr>
            <td style="border: none; width: 18%; padding: 2px;">Mata Pelajaran</td>
            <td style="border: none; width: 42%; padding: 2px;">: ${identitas.mapel}</td>
            <td style="border: none; width: 12%; padding: 2px;">Nama</td>
            <td style="border: none; width: 28%; padding: 2px;">: ...................................</td>
          </tr>
          <tr>
            <td style="border: none; padding: 2px;">Tanggal</td>
            <td style="border: none; padding: 2px;">: ${identitas.tanggal || '...................................'}</td>
            <td style="border: none; padding: 2px;">Kelas/Fase</td>
            <td style="border: none; padding: 2px;">: ${identitas.kelas} / ${formData.fase}</td>
          </tr>
        </table>
      `;
    } else {
      html += `<div class="title">${title} ${(identitas.jenis_asesmen || 'PENILAIAN').toUpperCase()}${paketLabel ? ` (PAKET ${paketLabel})` : ''}</div>`;
      if (!showKop || !kopImage) html += `<div class="title" style="margin-top:-15px;">${identitas.sekolah}</div>`;
      
      html += `
        <table style="border: none; margin-bottom: 20px; font-family: Arial, Helvetica, sans-serif; font-size: ${soalFontSize};">
          <tr><td style="border: none; width: 25%;">Mata Pelajaran</td><td style="border: none;">: ${identitas.mapel}</td></tr>
          <tr><td style="border: none;">Kelas/Fase</td><td style="border: none;">: ${identitas.kelas} / ${formData.fase}</td></tr>
          <tr><td style="border: none;">Semester/Tahun</td><td style="border: none;">: ${identitas.semester} / ${identitas.tahun}</td></tr>
          <tr><td style="border: none;">Nama Penyusun</td><td style="border: none;">: ${identitas.nama_guru}</td></tr>
        </table>
      `;
    }
    return html;
  };

  // Helper merender Pedoman Penskoran ke HTML Word
  const buildWordPenskoranSection = (soalObj, identitas) => {
    if (!soalObj) return '';
    const { rows, totalSoal, totalMaxScore } = getScoringSummary(soalObj);
    if (rows.length === 0) return '';

    let html = `<br clear="all" style="page-break-before:always;" />`;
    html += getWordHeader('PEDOMAN PENSKORAN (PAKET A, B, C)', identitas, false);

    html += `<div class="section-title">A. Rekapitulasi Bobot dan Skor Maksimal</div>`;
    html += `<table><thead><tr><th>No</th><th>Bentuk Soal</th><th>Nomor Soal</th><th>Jumlah Soal</th><th>Bobot / Soal</th><th>Skor Maksimal</th></tr></thead><tbody>`;
    rows.forEach((r, idx) => {
      html += `<tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${r.romawi}. ${r.label}</td>
        <td style="text-align:center;">${r.range}</td>
        <td style="text-align:center;">${r.count}</td>
        <td style="text-align:center;">${r.weight}</td>
        <td style="text-align:center; font-weight:bold;">${r.maxScore}</td>
      </tr>`;
    });
    html += `<tr style="background-color:#ecfdf5; font-weight:bold;">
      <td colspan="3" style="text-align:center;">TOTAL</td>
      <td style="text-align:center;">${totalSoal} Soal</td>
      <td style="text-align:center;">-</td>
      <td style="text-align:center;">${totalMaxScore}</td>
    </tr></tbody></table>`;

    html += `<div class="section-title">B. Rubrik dan Kriteria Penskoran per Bentuk Soal</div>`;
    rows.forEach((r) => {
      const criteria = getRubrikCriteria(r.key, r.weight);
      html += `<div class="question-block"><p style="font-weight:bold; margin-bottom:4px;">${r.romawi}. ${r.label} (Nomor ${r.range} — Bobot Maksimal: ${r.weight} Poin/Soal)</p>`;
      html += `<table><thead><tr><th style="width:18%;">Skor</th><th>Kriteria Penilaian</th></tr></thead><tbody>`;
      criteria.forEach(c => {
        html += `<tr><td style="text-align:center; font-weight:bold;">${c.skor}</td><td>${c.ket}</td></tr>`;
      });
      html += `</tbody></table></div>`;
    });

    html += `<div class="section-title">C. Rumus Pengolahan Nilai Akhir</div>`;
    html += `<div style="border:1px solid #0d6e52; background-color:#f0fdf4; padding:10px; text-align:center; font-weight:bold; margin-bottom:14px;">
      Nilai Akhir = (Jumlah Skor Perolehan ÷ ${totalMaxScore}) × 100
    </div>`;

    html += `<div class="section-title">D. Interval Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</div>`;
    html += `<table><thead><tr><th style="width:20%;">Interval Nilai</th><th style="width:25%;">Kategori / Predikat</th><th>Tindak Lanjut Pembelajaran</th></tr></thead><tbody>
      <tr><td style="text-align:center; font-weight:bold;">86 – 100</td><td style="text-align:center; font-weight:bold;">Sangat Baik (Mahir)</td><td>Sudah mencapai ketuntasan secara optimal; diberikan program pengayaan atau tantangan lanjutan.</td></tr>
      <tr><td style="text-align:center; font-weight:bold;">66 – 85</td><td style="text-align:center; font-weight:bold;">Baik (Tercapai)</td><td>Sudah mencapai ketuntasan tujuan pembelajaran; tidak perlu remedial.</td></tr>
      <tr><td style="text-align:center; font-weight:bold;">41 – 65</td><td style="text-align:center; font-weight:bold;">Cukup (Perlu Penguatan)</td><td>Belum mencapai ketuntasan; diberikan remedial pada indikator soal yang belum dikuasai.</td></tr>
      <tr><td style="text-align:center; font-weight:bold;">0 – 40</td><td style="text-align:center; font-weight:bold;">Perlu Bimbingan</td><td>Belum mencapai ketuntasan; diperlukan bimbingan intensif dan remedial menyeluruh.</td></tr>
    </tbody></table>`;

    return html;
  };

  // Helper merender Naskah Soal + Kunci Jawaban 1 Paket ke format HTML Word
  const buildWordPaketSection = (paketKey, soalObj, identitas) => {
    if (!soalObj) return '';
    let html = getWordHeader('', identitas, true, paketKey);
    let noUrut = 1;

    const renderWordImg = (category, idx, gambar) => {
      if (!gambar || (!gambar.deskripsi && !gambar.prompt_image)) return '';
      const key = getImageKey(category, idx, paketKey);
      if (generatedImages[key]) {
        return `<div style="text-align:center; margin:8px 0; page-break-inside:avoid;"><img src="${generatedImages[key]}" style="max-width:160px; max-height:160px; width:auto; height:auto;" /><p style="font-size:9pt; color:#333;">Keterangan: ${gambar.deskripsi || ''}</p></div>`;
      }
      return `<p style="font-style:italic; color:#555;">[Area Gambar: ${gambar.deskripsi || ''}]</p>`;
    };

    // I. Pilihan Ganda
    if (soalObj.pilihan_ganda?.length > 0) {
      html += `<div class="section-title">I. PILIHAN GANDA</div>`;
      html += `<p style="font-style:italic; margin-bottom:10px;">Berilah tanda silang (X) pada huruf A, B, C, atau D di depan jawaban yang paling tepat!</p>`;
      soalObj.pilihan_ganda.forEach((item, idx) => {
        html += `<div class="question-block"><p><b>${noUrut++}.</b> ${formatRichText(item.soal, true)}</p>`;
        html += renderWordImg('pilihan_ganda', idx, item.gambar);
        Object.entries(item.opsi || {}).forEach(([k, v]) => {
          html += `<p style="margin-left:22px;"><b>${k}.</b> ${formatRichText(v, true)}</p>`;
        });
        html += `</div>`;
      });
    }

    // II. Pilihan Ganda Kompleks
    if (soalObj.pg_kompleks?.length > 0) {
      html += `<div class="section-title">II. PILIHAN GANDA KOMPLEKS</div>`;
      html += `<p style="font-style:italic; margin-bottom:10px;">Berilah tanda centang (&#10003;) pada kotak pernyataan yang benar! (Jawaban benar dapat lebih dari satu)</p>`;
      soalObj.pg_kompleks.forEach((item, idx) => {
        html += `<div class="question-block"><p><b>${noUrut++}.</b> ${formatRichText(item.soal, true)}</p>`;
        html += renderWordImg('pg_kompleks', idx, item.gambar);
        (item.opsi || []).forEach(opt => {
          html += `<p style="margin-left:22px;">&#9744; ${formatRichText(opt, true)}</p>`;
        });
        html += `</div>`;
      });
    }

    // III. Menjodohkan (Digabung dalam 1 tabel utuh + 1 jawaban pengecoh di lajur kanan)
    if (soalObj.menjodohkan?.length > 0) {
      const items = soalObj.menjodohkan;
      const pilihanKanan = (Array.isArray(soalObj.menjodohkan_pilihan_kanan) && soalObj.menjodohkan_pilihan_kanan.length > 0)
        ? soalObj.menjodohkan_pilihan_kanan
        : [...items.map(it => it.kanan), ...(soalObj.pengecoh_menjodohkan ? [soalObj.pengecoh_menjodohkan] : [])];
      const maxRows = Math.max(items.length, pilihanKanan.length);

      html += `<div class="section-title">III. MENJODOHKAN</div>`;
      html += `<p style="font-style:italic; margin-bottom:10px;">Tariklah garis untuk menghubungkan setiap pernyataan di lajur kiri dengan satu pasangan jawaban yang tepat di lajur kanan! (Terdapat 1 jawaban pengecoh)</p>`;
      html += `<table style="width:100%; border-collapse:collapse; margin-top:6px; margin-bottom:16px;"><tbody>`;
      for (let r = 0; r < maxRows; r++) {
        const leftItem = items[r];
        const rightText = pilihanKanan[r];
        const leftNo = leftItem ? noUrut++ : '';
        const rightLetter = rightText ? `${String.fromCharCode(65 + r)}.` : '';
        html += `<tr style="page-break-inside:avoid;">`;
        if (leftItem) {
          html += `<td style="border:1px solid black; width:6%; text-align:center; font-weight:bold;">${leftNo}.</td>`;
          html += `<td style="border:1px solid black; width:36%;">${formatRichText(leftItem.kiri || leftItem.soal, true)}</td>`;
          html += `<td style="border:1px solid black; width:5%; text-align:center; font-weight:bold;">&#9679;</td>`;
        } else {
          html += `<td style="border:none;" colspan="3"></td>`;
        }
        html += `<td style="border:none; width:10%;"></td>`;
        if (rightText) {
          html += `<td style="border:1px solid black; width:5%; text-align:center; font-weight:bold;">&#9679;</td>`;
          html += `<td style="border:1px solid black; width:6%; text-align:center; font-weight:bold;">${rightLetter}</td>`;
          html += `<td style="border:1px solid black; width:32%;">${formatRichText(rightText, true)}</td>`;
        } else {
          html += `<td style="border:none;" colspan="3"></td>`;
        }
        html += `</tr>`;
      }
      html += `</tbody></table>`;
    }

    // IV. Isian Singkat
    if (soalObj.isian?.length > 0) {
      html += `<div class="section-title">IV. ISIAN SINGKAT</div>`;
      html += `<p style="font-style:italic; margin-bottom:10px;">Isilah titik-titik di bawah ini dengan jawaban yang singkat dan tepat!</p>`;
      soalObj.isian.forEach((item, idx) => {
        html += `<div class="question-block"><p><b>${noUrut++}.</b> ${formatRichText(item.soal, true)}</p>`;
        html += renderWordImg('isian', idx, item.gambar);
        html += `<p style="margin-left:22px;">Jawab: ............................................................................</p></div>`;
      });
    }

    // V. Uraian
    if (soalObj.uraian?.length > 0) {
      html += `<div class="section-title">V. URAIAN</div>`;
      html += `<p style="font-style:italic; margin-bottom:10px;">Jawablah pertanyaan-pertanyaan di bawah ini dengan jelas dan benar!</p>`;
      soalObj.uraian.forEach((item, idx) => {
        html += `<div class="question-block"><p><b>${noUrut++}.</b> ${formatRichText(item.soal, true)}</p>`;
        html += renderWordImg('uraian', idx, item.gambar);
        html += `<p style="margin-left:22px;">Jawab: ....................................................................................................</p>`;
        html += `<p style="margin-left:22px;">................................................................................................................</p></div>`;
      });
    }

    // Kunci Jawaban & Pembahasan Paket
    html += `<br clear="all" style="page-break-before:always;" />`;
    html += getWordHeader('KUNCI JAWABAN & PEMBAHASAN', identitas, false, paketKey);
    let kunciNo = 1;
    const cats = [
      { key: 'pilihan_ganda', label: 'I. Pilihan Ganda' },
      { key: 'pg_kompleks', label: 'II. Pilihan Ganda Kompleks' },
      { key: 'menjodohkan', label: 'III. Menjodohkan' },
      { key: 'isian', label: 'IV. Isian Singkat' },
      { key: 'uraian', label: 'V. Uraian' }
    ];
    cats.forEach(cat => {
      const list = soalObj[cat.key] || [];
      if (list.length === 0) return;
      html += `<div class="section-title">${cat.label}</div>`;
      list.forEach(item => {
        let kunciText = cat.key === 'menjodohkan'
          ? (item.kunci_pasangan || `${item.jawaban || '-'} (${item.kanan || ''})`)
          : (Array.isArray(item.jawaban) ? item.jawaban.join(', ') : (item.jawaban || '-'));
        html += `<div class="kunci"><p><b>No. ${kunciNo++} — Kunci:</b> ${formatRichText(kunciText, true)}</p>`;
        if (item.pembahasan) {
          html += `<p><b>Pembahasan:</b> ${formatRichText(item.pembahasan, true)}</p>`;
        }
        html += `</div>`;
      });
      if (cat.key === 'menjodohkan' && soalObj.pengecoh_menjodohkan) {
        html += `<p style="margin-left:20px; font-style:italic; color:#991b1b;"><b>Jawaban Pengecoh (Tidak Berpasangan):</b> ${soalObj.pengecoh_huruf ? `${soalObj.pengecoh_huruf} (${formatRichText(soalObj.pengecoh_menjodohkan, true)})` : formatRichText(soalObj.pengecoh_menjodohkan, true)}</p>`;
      }
    });

    return html;
  };

  const handleExportWord = (allPakets = false) => {
    if (!resultData) return;

    const pageSize = formData.ukuran_kertas === 'F4' ? 'size: 21.5cm 33cm;' : 'size: 21cm 29.7cm;';
    const buildWordFooterBlock = (footerId, paketKey) => `
      <div style="mso-element:footer;" id="${footerId}">
        <table style="width:100%; border:none; border-top:1px solid #64748b; margin:0; font-family:Arial, Helvetica, sans-serif; font-size:9pt; color:#334155;">
          <tr>
            <td style="border:none; text-align:left; padding:4pt 0 0 0;">${getSoalFooterText(paketKey)}</td>
            <td style="border:none; text-align:right; padding:4pt 0 0 0;">Halaman <span style="mso-field-code:' PAGE '"></span></td>
          </tr>
        </table>
      </div>
    `;

    const extraSectionStyles = allPakets && resultData.paket_soal
      ? PAKET_LIST.map((pKey) => `
          @page WordSection${pKey} { ${pageSize} margin: 0.8cm 1.5cm 1.8cm 1.5cm; mso-header-margin: 0cm; mso-footer-margin: 0.8cm; mso-footer: f${pKey}; }
          div.WordSection${pKey} { page: WordSection${pKey}; font-family: Arial, Helvetica, sans-serif; font-size: ${soalFontSize}; margin-top: 0pt; padding-top: 0pt; }
        `).join('\n')
      : '';

    let wordHtml = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <meta charset='utf-8'>
        <title>Export Word</title>
        <style>
          @page WordSection1 { ${pageSize} margin: 0.8cm 1.5cm 1.8cm 1.5cm; mso-header-margin: 0cm; mso-footer-margin: 0.8cm; mso-footer: f1; }
          div.WordSection1 { page: WordSection1; font-family: Arial, Helvetica, sans-serif; font-size: ${soalFontSize}; margin-top: 0pt; padding-top: 0pt; }
          ${extraSectionStyles}
          table { border-collapse: collapse; width: 100%; margin-bottom: 20px; font-family: Arial, Helvetica, sans-serif; font-size: ${soalFontSize}; page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          thead { display: table-header-group; }
          .question-block { page-break-inside: avoid; margin-bottom: 12px; }
          th, td { border: 1px solid black; padding: 5px; vertical-align: top; }
          th { background-color: #e2e8f0; font-weight: bold; text-align: center; }
          .title { font-size: 14pt; font-weight: bold; text-align: center; margin-bottom: 20px; text-transform: uppercase; font-family: Arial, Helvetica, sans-serif; }
          .section-title { font-size: ${soalFontSize}; font-weight: bold; margin-top: 20px; margin-bottom: 10px; font-family: Arial, Helvetica, sans-serif; page-break-after: avoid; }
          p, li, div { margin: 5px 0; line-height: 1.5; font-family: Arial, Helvetica, sans-serif; font-size: ${soalFontSize}; }
          .kunci { color: #065f46; font-style: italic; border-left: 2px solid #0d6e52; padding-left: 10px; margin-left: 20px; page-break-inside: avoid; }
        </style>
      </head>
      <body>
        <div class="WordSection1">
    `;

    const identitas = resultData.identitas;

    // 1. Materi Pembelajaran Lengkap & Terstruktur
    if (resultData.materi_pembelajaran && resultData.materi_pembelajaran.sub_materi?.length > 0) {
      const mat = resultData.materi_pembelajaran;
      if (showKop && kopImage) {
        wordHtml += `<div style="text-align: center; border-bottom: 2px solid black; padding-top: 0pt; padding-bottom: 4pt; margin-top: 0pt; margin-bottom: 12pt; line-height: 1;"><img src="${kopImage}" style="width: 100%; height: auto; display: block; margin: 0 auto; vertical-align: top;" /></div>`;
      }
      wordHtml += `<div style="margin-bottom: 15px;"><h3 style="font-size: 13pt; font-weight: bold; text-align: center; text-transform: uppercase; margin-bottom: 10px;">${mat.judul || 'MATERI PEMBELAJARAN'}</h3>`;
      if (mat.pengantar) {
        wordHtml += `<p style="text-align: justify; margin-bottom: 12px;">${formatRichText(mat.pengantar, true)}</p>`;
      }
      (mat.sub_materi || []).forEach((sub, idx) => {
        wordHtml += `<div class="question-block" style="margin-bottom: 18px;">`;
        wordHtml += `<p style="font-weight: bold; margin-top: 12px; font-size: 12.5pt;">${String.fromCharCode(65 + idx)}. ${formatRichText(sub.sub_judul, true)}</p>`;
        const key = getImageKey('materi', idx);
        if (sub.gambar && (sub.gambar.deskripsi || sub.gambar.prompt_image)) {
          if (generatedImages[key]) {
            wordHtml += `<div style="text-align: center; border: 1px solid #ccc; padding: 10px; margin: 10px auto; width: 220px; page-break-inside: avoid;"><img src="${generatedImages[key]}" style="max-width: 200px; max-height: 200px; width: auto; height: auto; display: block; margin: 0 auto;" /><p style="font-size: 9pt; font-weight: bold; margin-top: 5px; color: #333;">Ilustrasi: ${sub.gambar.deskripsi}</p></div>`;
          } else {
            wordHtml += `<p><i>[Ilustrasi Materi: ${sub.gambar.deskripsi}]</i></p>`;
          }
        }
        const konsepText = sub.penjelasan_konsep || sub.uraian || '';
        if (konsepText) {
          wordHtml += `<p style="text-align: justify;">${formatRichText(konsepText, true).replace(/\n/g, '<br/>')}</p>`;
        }
        if (Array.isArray(sub.uraian_rinci) && sub.uraian_rinci.length > 0) {
          sub.uraian_rinci.forEach((bag, bIdx) => {
            wordHtml += `<p style="font-weight: bold; margin-top: 8px; margin-left: 10px;">${idx + 1}.${bIdx + 1} ${formatRichText(bag.judul_bagian, true)}</p>`;
            wordHtml += `<p style="text-align: justify; margin-left: 18px;">${formatRichText(bag.isi, true)}</p>`;
          });
        }
        if (Array.isArray(sub.contoh_konkret) && sub.contoh_konkret.length > 0) {
          wordHtml += `<p style="font-weight: bold; margin-top: 8px;">Contoh Penerapan / Contoh Nyata:</p><ol style="margin-left: 20px;">`;
          sub.contoh_konkret.forEach(cth => { wordHtml += `<li>${formatRichText(cth, true)}</li>`; });
          wordHtml += `</ol>`;
        }
        if (sub.poin_penting && sub.poin_penting.length > 0) {
          wordHtml += `<p style="font-weight: bold; margin-top: 8px;">Poin-Poin Penting:</p><ul style="margin-left: 20px;">`;
          sub.poin_penting.forEach(pt => { wordHtml += `<li>${formatRichText(pt, true)}</li>`; });
          wordHtml += `</ul>`;
        }
        wordHtml += `</div>`;
      });
      if (mat.rangkuman) {
        wordHtml += `<div style="border: 1px solid #0d6e52; background-color: #f0fdf4; padding: 10px; page-break-inside: avoid; margin-top: 12px;"><p style="font-weight: bold;">Rangkuman Materi:</p><p style="text-align: justify;">${formatRichText(mat.rangkuman, true)}</p></div>`;
      }
      wordHtml += `</div><br clear="all" style="page-break-before:always;" />`;
    }

    // 2. 1 Kisi-Kisi (Berlaku untuk Paket A, B, dan C)
    if (resultData.kisi_kisi && resultData.kisi_kisi.length > 0) {
      wordHtml += getWordHeader('KISI-KISI (PAKET A, B, C)', identitas, false);
      wordHtml += `
        <table>
          <thead><tr><th>No</th><th>Materi</th><th>Indikator Soal</th><th>Level</th><th>Bentuk Soal</th></tr></thead>
          <tbody>
      `;
      resultData.kisi_kisi.forEach(k => {
        wordHtml += `<tr style="page-break-inside: avoid;"><td style="text-align:center;">${k.no}</td><td>${k.materi}</td><td>${k.indikator}</td><td style="text-align:center;">${k.level_kognitif}</td><td style="text-align:center;">${k.bentuk_soal}</td></tr>`;
      });
      wordHtml += `</tbody></table><br clear="all" style="page-break-before:always;" />`; 
    }

    // 3. Paket Soal (1 Paket Aktif atau Semua 3 Paket A, B, C)
    if (allPakets && resultData.paket_soal) {
      wordHtml += `${buildWordFooterBlock('f1', activePaket)}</div>`;
      PAKET_LIST.forEach((pKey, pIdx) => {
        wordHtml += `<div class="WordSection${pKey}">`;
        wordHtml += buildWordPaketSection(pKey, resultData.paket_soal[pKey], identitas);
        if (pIdx === PAKET_LIST.length - 1) {
          wordHtml += buildWordPenskoranSection(resultData.paket_soal[pKey], identitas);
        }
        wordHtml += `${buildWordFooterBlock(`f${pKey}`, pKey)}</div>`;
      });
      wordHtml += `</body></html>`;
    } else {
      wordHtml += buildWordPaketSection(activePaket, currentSoal, identitas);
      wordHtml += buildWordPenskoranSection(currentSoal, identitas);
      wordHtml += `${buildWordFooterBlock('f1', activePaket)}</div></body></html>`;
    }

    const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = allPakets
      ? `Lengkap_3Paket_Soal_${identitas.mapel}_Kelas_${identitas.kelas}.doc`
      : `Soal_Paket_${activePaket}_${identitas.mapel}_Kelas_${identitas.kelas}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportHTML = () => {
    if (!resultData || !currentSoal) return;
    const id = resultData.identitas;
    const guruWaRaw = formData.no_wa || id.no_wa || '';
    const pageSize = formData.ukuran_kertas === 'F4' ? '21.5cm 33cm' : 'A4';

    const quizEvalData = {
      waGuru: guruWaRaw,
      namaGuru: formData.nama_guru || id.nama_guru || 'Guru',
      mapel: id.mapel || formData.mapel,
      kelas: id.kelas || formData.kelas,
      paket: activePaket,
      jenisAsesmen: id.jenis_asesmen || formData.jenis_asesmen,
      pg: (currentSoal.pilihan_ganda || []).map(q => q.jawaban),
      pgk: (currentSoal.pg_kompleks || []).map(q => Array.isArray(q.jawaban) ? q.jawaban : [q.jawaban]),
      jodoh: (currentSoal.menjodohkan || []).map(q => q.jawaban || ''),
      isianCount: (currentSoal.isian || []).length,
      uraianCount: (currentSoal.uraian || []).length
    };

    let headerHtml = '';
    if (showKop && kopImage) {
      headerHtml += `<div class="text-center border-b-2 border-slate-800 pb-4 mb-8" style="margin-left: -1cm; margin-right: -1cm;"><img src="${kopImage}" alt="Kop Sekolah" class="w-full h-auto mx-auto object-contain" /></div>`;
    }
    
    headerHtml += `
      <div class="text-center pb-4 mb-6 border-b-2 border-slate-800">
         <span class="inline-block px-4 py-1 mb-2 bg-emerald-100 text-[#0d6e52] font-extrabold text-sm rounded-full uppercase tracking-wider">PAKET SOAL ${activePaket}</span>
         <h2 class="text-2xl font-bold uppercase tracking-wide text-emerald-900">${id.jenis_asesmen || 'PENILAIAN'}</h2>
         <h2 class="text-xl font-bold uppercase tracking-wide text-emerald-900">TAHUN PELAJARAN ${id.tahun}</h2>
       </div>`;

    let htmlContent = `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Soal Interaktif Paket ${activePaket}: ${id.mapel} - Kelas ${id.kelas}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Scheherazade+New:wght@400;700&display=swap" rel="stylesheet">
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          body { font-family: Arial, Helvetica, sans-serif; font-size: ${soalFontSize}; background-color: #f0fdf4; }
          .print-only { display: none; }
          input[type="radio"], input[type="checkbox"] { accent-color: #0d6e52; width: 1.25rem; height: 1.25rem; cursor: pointer; }
          .no-break { break-inside: avoid; page-break-inside: avoid; }
          @media print {
            html, body { background-color: white; margin: 0 !important; padding: 0 !important; font-family: Arial, Helvetica, sans-serif !important; font-size: ${soalFontSize} !important; }
            .no-print { display: none !important; }
            .print-only { display: block !important; }
            @page { size: ${pageSize}; margin: 1cm 1.5cm 1.5cm 1.5cm; }
            .ans-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; page-break-inside: avoid; }
            .ans-table th, .ans-table td { padding: 8px; border: 1px solid #cbd5e1; text-align: left; vertical-align: top; }
            .ans-table th { background-color: #f1f5f9; width: 150px; font-weight: bold; }
            .ans-list { list-style: none; padding: 0; margin: 0; }
            .ans-list li { margin-bottom: 8px; padding-bottom: 8px; border-bottom: 1px dashed #e2e8f0; page-break-inside: avoid; }
            .ans-section { margin-bottom: 24px; break-inside: avoid; page-break-inside: avoid; }
            .ans-title { font-weight: bold; font-size: 1.1rem; border-bottom: 2px solid #333; padding-bottom: 4px; margin-bottom: 10px; }
          }
        </style>
      </head>
      <body class="py-8 text-slate-800">
        <div id="quiz-container" class="max-w-4xl mx-auto bg-white p-6 sm:p-10 shadow-lg border border-emerald-200 rounded-2xl no-print">
          ${headerHtml}
          <div class="mb-10 p-6 bg-[#effdf6] border-2 border-[#6ee7b7] rounded-2xl">
            <h3 class="font-bold text-[#0d6e52] mb-4 flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              Identitas Siswa (Wajib Diisi)
            </h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-6">
               <div><label class="block text-xs font-bold text-[#0d6e52] uppercase mb-1">Nama Lengkap</label><input type="text" id="nama_siswa" placeholder="Masukkan nama lengkap..." class="w-full border border-emerald-300 rounded-xl p-3 outline-none shadow-sm"></div>
               <div><label class="block text-xs font-bold text-[#0d6e52] uppercase mb-1">Kelas / No. Absen</label><input type="text" id="kelas_siswa" placeholder="Misal: I-A / 12" class="w-full border border-emerald-300 rounded-xl p-3 outline-none shadow-sm"></div>
            </div>
            <p id="warn_msg" class="text-red-600 text-xs font-bold mt-3 hidden">Mohon isi Nama Lengkap terlebih dahulu sebelum mengirim jawaban!</p>
          </div>
          <div class="space-y-10">
    `;

    let soalCounter = 1;

    const renderHtmlImage = (category, idx, gambar) => {
      if (!gambar || (!gambar.deskripsi && !gambar.prompt_image)) return '';
      const key = getImageKey(category, idx, activePaket);
      if (generatedImages[key]) {
        return `<div class="my-4 text-center border border-slate-200 p-3 rounded-lg bg-white shadow-sm no-break" style="max-width: 180px; margin-left: 0; margin-right: auto;"><img src="${generatedImages[key]}" alt="${gambar.deskripsi}" style="max-width: 150px; max-height: 150px;" class="mx-auto rounded object-contain" /><p class="text-xs font-medium mt-2 text-slate-700">Keterangan: ${gambar.deskripsi}</p></div>`;
      }
      return `<p class="my-3 italic text-slate-500 text-center bg-slate-50 p-4 rounded-lg border border-dashed no-break" style="max-width: 200px; margin-left: 0;">[Area Gambar: ${gambar.deskripsi}]</p>`;
    };

    if (currentSoal.pilihan_ganda?.length > 0) {
      htmlContent += `<div><h3 class="font-bold border-b border-slate-300 pb-2">I. Pilihan Ganda</h3><p class="italic text-slate-600 mt-2 mb-4">Pilihlah satu jawaban yang paling tepat! (Bobot: 1 Poin/Soal)</p><div class="space-y-6">`;
      currentSoal.pilihan_ganda.forEach((item, idx) => {
        htmlContent += `<div class="flex gap-3 no-break" id="block_pg_${idx}"><span class="font-bold mt-1">${soalCounter}.</span><div class="flex-1 w-full"><p class="text-justify font-medium mb-2">${formatRichText(item.soal, true)}</p>` + renderHtmlImage('pilihan_ganda', idx, item.gambar) + `<div class="mt-3 space-y-2">`;
        Object.entries(item.opsi || {}).forEach(([key, val]) => {
          htmlContent += `<label class="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-emerald-50 cursor-pointer transition"><input type="radio" name="pg_${idx}" value="${key}" class="mt-1"><div><span class="font-bold mr-2">${key}.</span><span>${formatRichText(val, true)}</span></div></label>`;
        });
        htmlContent += `</div><div id="fb_pg_${idx}" class="mt-2 text-xs font-bold hidden"></div></div></div>`;
        soalCounter++;
      });
      htmlContent += `</div></div>`;
    }

    if (currentSoal.pg_kompleks?.length > 0) {
      htmlContent += `<div class="mt-10"><h3 class="font-bold border-b border-slate-300 pb-2">II. Pilihan Ganda Kompleks</h3><p class="italic text-slate-600 mt-2 mb-4">Berilah tanda centang (✓) pada kotak pernyataan yang benar! (Bobot Maks: 2 Poin/Soal)</p><div class="space-y-6">`;
      currentSoal.pg_kompleks.forEach((item, idx) => {
        htmlContent += `<div class="flex gap-3 no-break" id="block_pgk_${idx}"><span class="font-bold mt-1">${soalCounter}.</span><div class="flex-1 w-full"><p class="text-justify font-medium mb-2">${formatRichText(item.soal, true)}</p>` + renderHtmlImage('pg_kompleks', idx, item.gambar) + `<div class="mt-3 space-y-2">`;
        (item.opsi || []).forEach(opt => {
          htmlContent += `<label class="flex items-start gap-3 p-3 rounded-xl border border-slate-200 hover:bg-emerald-50 cursor-pointer transition"><input type="checkbox" name="pgk_${idx}" value="${opt}" class="mt-1 rounded"><span>${formatRichText(opt, true)}</span></label>`;
        });
        htmlContent += `</div><div id="fb_pgk_${idx}" class="mt-2 text-xs font-bold hidden"></div></div></div>`;
        soalCounter++;
      });
      htmlContent += `</div></div>`;
    }

    if (currentSoal.menjodohkan?.length > 0) {
      const pilihanKanan = (Array.isArray(currentSoal.menjodohkan_pilihan_kanan) && currentSoal.menjodohkan_pilihan_kanan.length > 0)
        ? currentSoal.menjodohkan_pilihan_kanan
        : [...currentSoal.menjodohkan.map(p => p.kanan), ...(currentSoal.pengecoh_menjodohkan ? [currentSoal.pengecoh_menjodohkan] : [])];

      htmlContent += `<div class="mt-10"><h3 class="font-bold border-b border-slate-300 pb-2">III. Menjodohkan</h3><p class="italic text-slate-600 mt-2 mb-4">Pilihlah satu pasangan jawaban yang tepat di lajur kanan untuk setiap pernyataan di lajur kiri! Terdapat 1 jawaban pengecoh. (Bobot: 1 Poin/Nomor)</p>`;
      htmlContent += `<div class="bg-emerald-50/50 p-4 sm:p-5 rounded-xl border border-emerald-200">`;
      htmlContent += `<h4 class="font-bold text-center mb-3 text-[#0d6e52]">Daftar Pilihan Jawaban (Kanan) — Termasuk 1 Pengecoh:</h4><div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-6">`;
      pilihanKanan.forEach((kanan, i) => {
        htmlContent += `<div class="border border-emerald-200 bg-white p-2.5 rounded-lg shadow-sm"><span class="font-bold mr-2 text-[#0d6e52]">${String.fromCharCode(65 + i)}.</span>${formatRichText(kanan, true)}</div>`;
      });
      htmlContent += `</div><div class="space-y-3">`;
      currentSoal.menjodohkan.forEach((item, idx) => {
        htmlContent += `<div class="bg-white p-3.5 border border-slate-200 rounded-xl shadow-sm no-break" id="block_jodoh_${idx}"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div class="font-medium flex items-start gap-2"><span class="font-bold text-[#0d6e52]">${soalCounter}.</span><span>${formatRichText(item.kiri || item.soal, true)}</span></div><div class="flex items-center gap-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200 shrink-0"><span class="text-xs font-bold text-slate-500 uppercase tracking-wide">Pasangan:</span><select name="jodoh_${idx}" class="border border-slate-300 rounded p-1.5 bg-white cursor-pointer font-bold"><option value="">- Pilih -</option>`;
        pilihanKanan.forEach((_, optIdx) => {
          const huruf = String.fromCharCode(65 + optIdx);
          htmlContent += `<option value="${huruf}">${huruf}</option>`;
        });
        htmlContent += `</select></div></div><div id="fb_jodoh_${idx}" class="mt-2 text-xs font-bold hidden"></div></div>`;
        soalCounter++;
      });
      htmlContent += `</div></div></div>`;
    }

    if (currentSoal.isian?.length > 0) {
      htmlContent += `<div class="mt-10"><h3 class="font-bold border-b border-slate-300 pb-2">IV. Isian Singkat</h3><p class="italic text-slate-600 mt-2 mb-4">Ketiklah jawaban yang singkat dan tepat pada kolom yang tersedia!</p><div class="space-y-6">`;
      currentSoal.isian.forEach((item, idx) => {
        htmlContent += `<div class="flex gap-3 no-break"><span class="font-bold mt-1">${soalCounter}.</span><div class="flex-1 w-full"><p class="text-justify font-medium mb-2">${formatRichText(item.soal, true)}</p>` + renderHtmlImage('isian', idx, item.gambar) + `<div class="mt-3"><input type="text" name="isian_${idx}" placeholder="Ketik jawaban singkat di sini..." class="w-full border-b-2 border-slate-300 hover:border-emerald-500 focus:border-[#0d6e52] bg-slate-50/50 py-3 px-2 outline-none font-medium"></div></div></div>`;
        soalCounter++;
      });
      htmlContent += `</div></div>`;
    }

    if (currentSoal.uraian?.length > 0) {
      htmlContent += `<div class="mt-10"><h3 class="font-bold border-b border-slate-300 pb-2">V. Uraian</h3><p class="italic text-slate-600 mt-2 mb-4">Jawablah pertanyaan-pertanyaan di bawah ini dengan uraian yang jelas dan tepat pada kotak yang tersedia!</p><div class="space-y-6">`;
      currentSoal.uraian.forEach((item, idx) => {
        htmlContent += `<div class="flex gap-3 no-break"><span class="font-bold mt-1">${soalCounter}.</span><div class="flex-1 w-full"><p class="text-justify font-medium mb-2">${formatRichText(item.soal, true)}</p>` + renderHtmlImage('uraian', idx, item.gambar) + `<div class="mt-3"><textarea name="uraian_${idx}" rows="4" placeholder="Ketik uraian jawaban secara lengkap di sini..." class="w-full border border-slate-300 rounded-xl focus:border-[#0d6e52] focus:ring-2 focus:ring-emerald-200 bg-white p-4 outline-none resize-y"></textarea></div></div></div>`;
        soalCounter++;
      });
      htmlContent += `</div></div>`;
    }

    htmlContent += `
          </div>

          <div id="score-panel" class="mt-10 p-6 bg-emerald-50 border-2 border-[#0d6e52] rounded-2xl hidden text-center shadow-md">
            <h3 class="text-lg font-extrabold text-[#0d6e52] uppercase tracking-wider">Hasil Koreksi Otomatis (Paket ${activePaket})</h3>
            <div class="my-4 inline-block bg-white px-8 py-4 rounded-2xl border border-emerald-200 shadow-sm">
              <div class="text-xs font-bold text-slate-500 uppercase">Nilai Akhir Siswa</div>
              <div id="final-score-text" class="text-5xl font-extrabold text-[#0d6e52] mt-1">0</div>
              <div id="detail-poin-text" class="text-xs font-semibold text-emerald-700 mt-1"></div>
            </div>
            <p id="score-note-text" class="text-xs text-slate-600 max-w-md mx-auto"></p>
          </div>

          <div class="mt-14 pt-8 border-t border-slate-200 text-center no-print bg-slate-50 -mx-6 sm:-mx-10 -mb-6 sm:-mb-10 p-6 sm:p-10 rounded-b-2xl">
            <h4 class="font-bold text-lg text-slate-800 mb-2">Sudah Selesai Mengerjakan?</h4>
            <p class="text-sm text-slate-500 mb-6 max-w-lg mx-auto">Klik tombol hijau di bawah untuk menghitung skor otomatis dan langsung mengirimkan hasil pekerjaan ke WhatsApp Guru.</p>
            
            <div class="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button onclick="selesaiDanKirimWA()" class="px-8 py-4 bg-[#0d6e52] hover:bg-[#09543e] text-white text-base font-bold rounded-xl shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>
                Selesai & Kirim Hasil ke WhatsApp Guru
              </button>

              <button onclick="cetakJawabanSiswa()" class="px-6 py-4 bg-slate-700 hover:bg-slate-800 text-white text-sm font-bold rounded-xl shadow-md transition-all flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
                Cetak Lembar Jawaban (PDF)
              </button>
            </div>
            <p class="text-xs text-slate-400 mt-6">${id.nama_guru}_Paket_${activePaket}_${id.jenis_asesmen || 'Asesmen'}_${id.mapel}_${id.kelas}_${id.semester}_${id.tahun}</p>
          </div>
        </div>

        <div id="print-container" class="max-w-3xl mx-auto bg-white print-only">
            <h2 style="font-size: 24px; font-weight: bold; text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; text-transform: uppercase;">
              LEMBAR JAWABAN & HASIL SKOR SISWA (PAKET ${activePaket})
            </h2>
            <div id="print-identitas"></div>
            <div style="margin-top: 30px;" id="print-jawaban"></div>
            <div style="margin-top: 50px; text-align: right; font-size: 14px;" class="no-break">
               <p>Tanggal Mengerjakan: .......................................</p><br><br><br>
               <p style="text-decoration: underline; font-weight: bold;">( TTD Siswa )</p>
            </div>
        </div>

        <script>
          const QUIZ_DATA = ${JSON.stringify(quizEvalData)};

          function normalizePhone(phone) {
            let p = (phone || '').replace(/[^0-9]/g, '');
            if (p.startsWith('0')) p = '62' + p.slice(1);
            return p;
          }

          function hitungSkorDanEvaluasi() {
            let diperoleh = 0;
            let maksimal = 0;
            let rincianWA = [];
            let noUrut = 1;

            QUIZ_DATA.pg.forEach((kunci, idx) => {
              maksimal += 1;
              const el = document.querySelector('input[name="pg_' + idx + '"]:checked');
              const jawab = el ? el.value : '-';
              const isBenar = jawab.toUpperCase() === String(kunci).trim().toUpperCase();
              if (isBenar) diperoleh += 1;

              const fb = document.getElementById('fb_pg_' + idx);
              if (fb) {
                fb.classList.remove('hidden');
                fb.innerHTML = isBenar 
                  ? '<span class="text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md">✓ Benar (+1 Poin)</span>'
                  : '<span class="text-red-600 bg-red-50 px-2.5 py-1 rounded-md">✗ Salah (Jawaban Anda: ' + jawab + ')</span>';
              }
              rincianWA.push(noUrut + '. PG: ' + jawab + (isBenar ? ' (✓)' : ' (✗)'));
              noUrut++;
            });

            QUIZ_DATA.pgk.forEach((kunciArr, idx) => {
              maksimal += 2;
              const els = document.querySelectorAll('input[name="pgk_' + idx + '"]:checked');
              const dipilih = Array.from(els).map(e => e.value.trim());
              const kunciNorm = (kunciArr || []).map(k => String(k).trim());
              const totalKunci = Math.max(1, kunciNorm.length);

              let jmlBenar = 0;
              let jmlSalah = 0;
              dipilih.forEach(d => {
                if (kunciNorm.includes(d)) jmlBenar++;
                else jmlSalah++;
              });

              let skorSoal = Math.max(0, ((jmlBenar - jmlSalah) / totalKunci) * 2);
              skorSoal = Math.round(skorSoal * 100) / 100;
              diperoleh += skorSoal;

              const fb = document.getElementById('fb_pgk_' + idx);
              if (fb) {
                fb.classList.remove('hidden');
                fb.innerHTML = '<span class="text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-md">Skor PG Kompleks: +' + skorSoal + ' / 2 Poin</span>';
              }
              rincianWA.push(noUrut + '. PGK: [' + (dipilih.length ? dipilih.join('; ') : '-') + '] (+' + skorSoal + ')');
              noUrut++;
            });

            QUIZ_DATA.jodoh.forEach((kunciHuruf, idx) => {
              maksimal += 1;
              const sel = document.querySelector('[name="jodoh_' + idx + '"]');
              const val = sel && sel.value ? sel.value.trim().toUpperCase() : '-';
              const tepat = val === String(kunciHuruf).trim().toUpperCase();
              if (tepat) diperoleh += 1;

              const fb = document.getElementById('fb_jodoh_' + idx);
              if (fb) {
                fb.classList.remove('hidden');
                fb.innerHTML = tepat
                  ? '<span class="text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md">✓ Benar (+1 Poin)</span>'
                  : '<span class="text-red-600 bg-red-50 px-2.5 py-1 rounded-md">✗ Salah (Pilihan Anda: ' + val + ')</span>';
              }
              rincianWA.push(noUrut + '. Jodoh: ' + val + (tepat ? ' (✓)' : ' (✗)'));
              noUrut++;
            });

            for (let i = 0; i < QUIZ_DATA.isianCount; i++) {
              const el = document.querySelector('[name="isian_' + i + '"]');
              const val = el && el.value.trim() ? el.value.trim() : '-';
              rincianWA.push(noUrut + '. Isian: ' + val);
              noUrut++;
            }
            for (let i = 0; i < QUIZ_DATA.uraianCount; i++) {
              const el = document.querySelector('[name="uraian_' + i + '"]');
              const val = el && el.value.trim() ? el.value.trim() : '-';
              rincianWA.push(noUrut + '. Uraian: ' + val);
              noUrut++;
            }

            const nilaiAkhir = maksimal > 0 ? Math.round((diperoleh / maksimal) * 100) : 0;
            const hanyaObjektif = (QUIZ_DATA.isianCount === 0 && QUIZ_DATA.uraianCount === 0);

            const panel = document.getElementById('score-panel');
            if (panel && maksimal > 0) {
              panel.classList.remove('hidden');
              document.getElementById('final-score-text').innerText = nilaiAkhir;
              document.getElementById('detail-poin-text').innerText = 'Total Poin: ' + diperoleh + ' dari ' + maksimal + ' Poin Maksimal';
              document.getElementById('score-note-text').innerText = hanyaObjektif
                ? 'Seluruh soal bersifat objektif (PG, PG Kompleks, Menjodohkan) dan telah dikoreksi 100% secara otomatis.'
                : 'Skor di atas adalah skor soal objektif. Soal Isian/Uraian akan diperiksa lebih lanjut oleh Guru.';
            }

            return { diperoleh, maksimal, nilaiAkhir, hanyaObjektif, rincianWA };
          }

          function selesaiDanKirimWA() {
            const nama = document.getElementById('nama_siswa').value.trim();
            const kelas = document.getElementById('kelas_siswa').value.trim() || '-';
            const warnEl = document.getElementById('warn_msg');

            if (!nama) {
              warnEl.classList.remove('hidden');
              document.getElementById('nama_siswa').focus();
              return;
            }
            warnEl.classList.add('hidden');

            const hasil = hitungSkorDanEvaluasi();
            document.getElementById('score-panel')?.scrollIntoView({ behavior: 'smooth' });

            let pesan = '*HASIL PENGERJAAN SOAL INTERAKTIF (PAKET ' + QUIZ_DATA.paket + ')*\\n';
            pesan += '----------------------------------------\\n';
            pesan += '*Mata Pelajaran:* ' + QUIZ_DATA.mapel + '\\n';
            pesan += '*Nama Siswa:* ' + nama + '\\n';
            pesan += '*Kelas / Absen:* ' + kelas + '\\n';
            if (hasil.maksimal > 0) {
              pesan += '*SKOR OTOMATIS:* *' + hasil.nilaiAkhir + ' / 100*\\n';
              pesan += '*Detail Poin:* ' + hasil.diperoleh + ' dari ' + hasil.maksimal + ' poin\\n';
            }
            pesan += '----------------------------------------\\n';
            pesan += '*Rincian Jawaban:*\\n' + hasil.rincianWA.join('\\n');

            const targetPhone = normalizePhone(QUIZ_DATA.waGuru);
            const waUrl = targetPhone 
              ? 'https://wa.me/' + targetPhone + '?text=' + encodeURIComponent(pesan)
              : 'https://wa.me/?text=' + encodeURIComponent(pesan);

            setTimeout(() => {
              window.open(waUrl, '_blank');
            }, 600);
          }

          function cetakJawabanSiswa() {
             const nama = document.getElementById('nama_siswa').value.trim() || '- (Belum Diisi)';
             const kelas = document.getElementById('kelas_siswa').value.trim() || '- (Belum Diisi)';
             const warnEl = document.getElementById('warn_msg');

             if(nama.includes('Belum Diisi')) {
                warnEl.classList.remove('hidden');
                document.getElementById('nama_siswa').focus();
                return;
             }
             warnEl.classList.add('hidden');

             const hasil = hitungSkorDanEvaluasi();

             let identitasHtml = '<table class="ans-table" style="width: 100%; max-width: 550px; margin-bottom: 30px;">';
             identitasHtml += '<tr><th style="width: 150px; text-transform: uppercase;">Nama Siswa</th><td><b>' + nama + '</b></td></tr>';
             identitasHtml += '<tr><th style="text-transform: uppercase;">Kelas / Absen</th><td>' + kelas + '</td></tr>';
             identitasHtml += '<tr><th style="text-transform: uppercase;">Mata Pelajaran</th><td>${id.mapel} (Paket ${activePaket})</td></tr>';
             if (hasil.maksimal > 0) {
               identitasHtml += '<tr><th style="text-transform: uppercase; background:#dcfce7;">Skor Otomatis</th><td><b style="font-size:18px; color:#0d6e52;">' + hasil.nilaiAkhir + ' / 100</b> (' + hasil.diperoleh + ' dari ' + hasil.maksimal + ' poin)</td></tr>';
             }
             identitasHtml += '</table>';
             document.getElementById('print-identitas').innerHTML = identitasHtml;

             let jawabanHtml = ''; let offsetCounter = 1;
             const getRadioAnswer = (name) => { const el = document.querySelector('input[name="' + name + '"]:checked'); return el ? el.value : '<span style="color:red; font-style:italic;">(Kosong)</span>'; }
             const getCheckboxAnswer = (name) => { const els = document.querySelectorAll('input[name="' + name + '"]:checked'); const vals = Array.from(els).map(el => el.value); return vals.length > 0 ? vals.join(', ') : '<span style="color:red; font-style:italic;">(Kosong)</span>'; }
             const getTextAnswer = (name) => { const el = document.querySelector('[name="' + name + '"]'); return el && el.value.trim() !== '' ? el.value.trim() : '<span style="color:red; font-style:italic;">(Kosong)</span>'; }

             const pgCount = ${currentSoal.pilihan_ganda?.length || 0};
             if(pgCount > 0) {
                 jawabanHtml += '<div class="ans-section"><div class="ans-title">I. Pilihan Ganda</div><ul class="ans-list">';
                 for(let i=0; i<pgCount; i++) { jawabanHtml += '<li><b>' + (offsetCounter++) + '.</b> ' + getRadioAnswer('pg_'+i) + '</li>'; }
                 jawabanHtml += '</ul></div>';
             }

             const pgkCount = ${currentSoal.pg_kompleks?.length || 0};
             if(pgkCount > 0) {
                 jawabanHtml += '<div class="ans-section"><div class="ans-title">II. Pilihan Ganda Kompleks</div><ul class="ans-list">';
                 for(let i=0; i<pgkCount; i++) { jawabanHtml += '<li><b>' + (offsetCounter++) + '.</b> ' + getCheckboxAnswer('pgk_'+i) + '</li>'; }
                 jawabanHtml += '</ul></div>';
             }

             const jodohCount = ${currentSoal.menjodohkan?.length || 0};
             if(jodohCount > 0) {
                 jawabanHtml += '<div class="ans-section"><div class="ans-title">III. Menjodohkan</div><ul class="ans-list">';
                 for(let i=0; i<jodohCount; i++) {
                     jawabanHtml += '<li><b>' + (offsetCounter++) + '.</b> Pasangan: ' + getTextAnswer('jodoh_'+i) + '</li>';
                 }
                 jawabanHtml += '</ul></div>';
             }

             const isianCount = ${currentSoal.isian?.length || 0};
             if(isianCount > 0) {
                 jawabanHtml += '<div class="ans-section"><div class="ans-title">IV. Isian Singkat</div><ul class="ans-list">';
                 for(let i=0; i<isianCount; i++) { jawabanHtml += '<li><b>' + (offsetCounter++) + '.</b> ' + getTextAnswer('isian_'+i) + '</li>'; }
                 jawabanHtml += '</ul></div>';
             }

             const uraianCount = ${currentSoal.uraian?.length || 0};
             if(uraianCount > 0) {
                 jawabanHtml += '<div class="ans-section"><div class="ans-title">V. Uraian</div><ul class="ans-list">';
                 for(let i=0; i<uraianCount; i++) {
                     let ans = getTextAnswer('uraian_'+i).replace(/\\n/g, '<br>');
                     jawabanHtml += '<li><b>' + (offsetCounter++) + '.</b><br><div style="margin-top:5px; padding-left:15px;">' + ans + '</div></li>';
                 }
                 jawabanHtml += '</ul></div>';
             }

             document.getElementById('print-jawaban').innerHTML = jawabanHtml;
             window.print();
          }
        </script>
      </body>
      </html>
    `;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Soal_Interaktif_Paket_${activePaket}_${id.mapel}_Kelas_${id.kelas}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const renderImageBlock = (category, index, gambar, paketKey = activePaket) => {
    if (!gambar || (!gambar.deskripsi && !gambar.prompt_image)) return null;
    const key = getImageKey(category, index, paketKey);
    return (
      <div className="my-3 flex flex-col items-start gap-2 print:mx-auto">
        {generatedImages[key] ? (
          <div className="text-center border border-slate-200 p-2 rounded-lg bg-white shadow-sm print:border-none print:shadow-none print:p-0" style={{ maxWidth: '180px' }}>
            <img src={generatedImages[key]} alt={gambar.deskripsi} className="generated-img rounded mx-auto" style={{ maxWidth: '150px', maxHeight: '150px', objectFit: 'contain' }} />
            <p className="text-xs font-medium text-slate-700 mt-1">Keterangan: {gambar.deskripsi}</p>
          </div>
        ) : (
          <div className="bg-slate-50 p-4 border border-slate-300 border-dashed rounded text-center w-full max-w-[200px] print:block print:mx-auto">
            <p className="text-xs text-slate-500 italic mb-2">[Area Gambar: {gambar.deskripsi}]</p>
            {imageErrors[key] && <p className="text-xs text-red-500">{imageErrors[key]}</p>}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 mt-1 print:hidden">
          <button type="button" onClick={() => handleGenerateImage(category, index, gambar.prompt_image, paketKey)} disabled={loadingImages[key]} className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-[#0d6e52] border border-emerald-200 text-xs font-bold rounded-lg transition disabled:opacity-50">
            {loadingImages[key] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
            {loadingImages[key] ? 'Memproses...' : (generatedImages[key] ? 'Buat Ulang' : 'Generate Gambar AI')}
          </button>
          <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold rounded-lg transition cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Upload Manual
            <input type="file" accept="image/*" className="hidden" onChange={(e) => handleImageUpload(category, index, e, paketKey)} />
          </label>
          <button type="button" onClick={() => removeImageFromQuestion(category, index, paketKey)} className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold rounded-lg transition">
            <Trash2 className="w-3.5 h-3.5" /> Hapus Gambar
          </button>
        </div>
      </div>
    );
  };

  const renderEditForm = () => {
    if (!editingQuestion) return null;
    const { category, data, paket } = editingQuestion;
    return (
      <div className="w-full bg-[#effdf6] p-5 rounded-2xl border-2 border-[#6ee7b7] print:hidden mb-4 shadow-sm font-sans text-sm">
        <h4 className="text-sm font-extrabold text-[#0d6e52] mb-4 flex items-center gap-2">
          <Edit3 size={18}/> Edit Instrumen Soal (Paket {paket || activePaket})
        </h4>
        
        {category !== 'menjodohkan' && (
          <div className="mb-4">
             <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Teks Pertanyaan</label>
             <textarea className="w-full p-3 border border-emerald-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#10b981] bg-white shadow-inner" rows={3} value={data.soal} onChange={e => handleEditChange('soal', e.target.value)} />
          </div>
        )}

        {category === 'pilihan_ganda' && (
          <div className="mb-4 bg-white p-4 rounded-xl border border-emerald-200 shadow-sm space-y-3">
             <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Opsi Jawaban</label>
             {Object.entries(data.opsi || {}).map(([k, v]) => (
                <div key={k} className="flex gap-3 items-center">
                  <span className="font-bold w-7 text-center text-[#0d6e52] bg-emerald-50 border border-emerald-200 p-1.5 rounded-lg">{k}</span>
                  <input type="text" className="flex-1 p-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-[#0d6e52] focus:ring-1 focus:ring-[#10b981]" value={String(v ?? '')} onChange={e => handleEditChange('opsi', e.target.value, k)} />
                </div>
             ))}
             <div className="mt-3 pt-3 border-t border-slate-100">
               <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Kunci Jawaban</label>
               <select className="p-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-[#0d6e52] bg-white min-w-[100px] font-bold" value={data.jawaban} onChange={e => handleEditChange('jawaban', e.target.value)}>
                 {Object.keys(data.opsi || {}).map(k => <option key={k} value={k}>{k}</option>)}
               </select>
             </div>
          </div>
        )}

        {category === 'pg_kompleks' && (
          <div className="mb-4 bg-white p-4 rounded-xl border border-emerald-200 shadow-sm space-y-3">
             <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Pernyataan Opsi</label>
             {(data.opsi || []).map((opt, i) => (
                <div key={i} className="flex gap-3 items-center">
                  <div className="w-5 h-5 border-2 border-emerald-400 rounded-sm shrink-0 bg-emerald-50"></div>
                  <input type="text" className="flex-1 p-2 border border-slate-300 rounded-lg text-sm outline-none focus:border-[#0d6e52]" value={opt} onChange={e => handleEditChange('opsi_pgk', e.target.value, null, i)} />
                </div>
             ))}
          </div>
        )}

        {category === 'menjodohkan' && (
           <div className="mb-4 space-y-4">
             <div className="bg-white p-4 rounded-xl border border-emerald-200 shadow-sm space-y-3">
               <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">Daftar Pernyataan Kiri & Pasangan Jawaban Kanan (1 Kesatuan)</label>
               {(data.items || []).map((p, i) => (
                  <div key={i} className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                      <span className="text-xs font-extrabold text-[#0d6e52] bg-emerald-100 w-7 h-7 rounded-lg flex items-center justify-center shrink-0">{i + 1}</span>
                      <input type="text" className="flex-1 p-2 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:border-[#0d6e52]" placeholder="Pernyataan Kiri" value={p.kiri || ''} onChange={e => handleEditChange('jodoh_kiri', e.target.value, null, i)} />
                      <span className="text-emerald-600 font-bold hidden sm:block">→</span>
                      <input type="text" className="flex-1 p-2 border border-slate-300 rounded-lg text-sm bg-white outline-none focus:border-[#0d6e52]" placeholder="Pasangan Jawaban Kanan" value={p.kanan || ''} onChange={e => handleEditChange('jodoh_kanan', e.target.value, null, i)} />
                    </div>
                    <input type="text" className="w-full p-2 border border-slate-200 rounded-lg text-xs bg-white outline-none focus:border-[#0d6e52]" placeholder="Pembahasan singkat (opsional)..." value={p.pembahasan || ''} onChange={e => handleEditChange('jodoh_pembahasan', e.target.value, null, i)} />
                  </div>
               ))}
             </div>

             <div className="bg-amber-50 p-4 rounded-xl border border-amber-300 shadow-sm">
               <label className="block text-xs font-bold text-amber-900 uppercase tracking-wider mb-1.5">
                 + 1 Jawaban Pengecoh (Tidak Berpasangan di Lajur Kanan)
               </label>
               <input
                 type="text"
                 className="w-full p-2.5 border border-amber-300 rounded-lg text-sm bg-white font-medium outline-none focus:border-amber-600"
                 placeholder="Masukkan 1 teks jawaban pengecoh..."
                 value={data.pengecoh || ''}
                 onChange={e => handleEditChange('jodoh_pengecoh', e.target.value)}
               />
               <p className="text-[11px] text-amber-800 mt-1">
                 Saat disimpan, urutan pilihan di lajur kanan akan otomatis diperbarui dan kunci huruf disesuaikan secara akurat.
               </p>
             </div>
           </div>
        )}

        {(category === 'isian' || category === 'uraian') && (
          <div className="mb-4">
             <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Kunci Jawaban</label>
             <textarea className="w-full p-3 border border-emerald-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#10b981] bg-white shadow-inner" rows={2} value={data.jawaban || ''} onChange={e => handleEditChange('jawaban', e.target.value)} />
          </div>
        )}

        {category !== 'menjodohkan' && (
          <div className="mb-5">
             <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Pembahasan Singkat</label>
             <textarea className="w-full p-3 border border-emerald-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-[#10b981] bg-white shadow-inner" rows={2} value={data.pembahasan || ''} onChange={e => handleEditChange('pembahasan', e.target.value)} />
          </div>
        )}

        <div className="flex gap-3">
          <button type="button" onClick={saveEdit} className="bg-[#0d6e52] text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-[#09543e] flex items-center gap-2 shadow-sm transition-transform active:scale-95"><Save size={18}/> Simpan Perubahan</button>
          <button type="button" onClick={cancelEdit} className="bg-white border-2 border-emerald-400 text-[#0d6e52] px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-emerald-50 flex items-center gap-2 transition-transform active:scale-95"><X size={18}/> Batal</button>
        </div>
      </div>
    );
  };

  const renderIdentitasHeader = (title, isSoal = false, paketLabel = '') => (
    <div className="kop-header-wrap mb-5 mt-0 pt-0">
      {showKop && kopImage && (
        <div className="kop-img-box mb-3 mt-0 pt-0 text-center border-b-2 border-black pb-1.5 leading-none">
           <img src={kopImage} alt="Kop Sekolah" className="w-full max-h-32 mx-auto object-contain block mt-0 pt-0 align-top" />
        </div>
      )}
      
      {isSoal ? (
        <div className="border-b-2 border-black pb-4 text-center">
          <h2 className="text-xl font-bold uppercase tracking-wide">
            {resultData.identitas.jenis_asesmen}
          </h2>
          <h2 className="text-lg font-bold uppercase tracking-wide">TAHUN PELAJARAN {resultData.identitas.tahun}</h2>
          {(!showKop || !kopImage) && <h3 className="text-lg font-bold mt-1">{resultData.identitas.sekolah}</h3>}
          <div className="mt-6 flex flex-col sm:flex-row justify-between text-left max-w-4xl mx-auto font-bold gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex"><span className="w-40">Mata Pelajaran</span><span>: {resultData.identitas.mapel}</span></div>
              <div className="flex"><span className="w-40">Tanggal</span><span>: {resultData.identitas.tanggal || '...................................'}</span></div>
            </div>
            <div className="space-y-2 flex-1 sm:pl-10">
              <div className="flex"><span className="w-28">Nama</span><span className="flex-1">: ...................................</span></div>
              <div className="flex"><span className="w-28">Kelas/Fase</span><span className="flex-1">: {resultData.identitas.kelas} / {formData.fase}</span></div>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-b-2 border-black pb-4 text-center">
          <h2 className="text-xl font-bold uppercase tracking-wide">
            {title} {resultData.identitas.jenis_asesmen} {paketLabel ? `(PAKET ${paketLabel})` : ''}
          </h2>
          {(!showKop || !kopImage) && <h3 className="text-lg font-bold mt-1">{resultData.identitas.sekolah}</h3>}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 text-left max-w-3xl mx-auto font-semibold">
            <div className="flex"><span className="w-36">Mata Pelajaran</span><span>: {resultData.identitas.mapel}</span></div>
            <div className="flex"><span className="w-36">Kelas / Fase</span><span>: {resultData.identitas.kelas} / {formData.fase}</span></div>
            <div className="flex"><span className="w-36">Semester / Tahun</span><span>: {resultData.identitas.semester} / {resultData.identitas.tahun}</span></div>
            <div className="flex"><span className="w-36">Penyusun</span><span>: {resultData.identitas.nama_guru}</span></div>
          </div>
        </div>
      )}
    </div>
  );

  // --- HALAMAN LOGIN ---
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#064e3b] via-[#0d6e52] to-[#10b981] flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-emerald-100">
          <div className="bg-[#0d6e52] p-8 text-center text-white relative">
            <div className="w-16 h-16 bg-white/15 backdrop-blur-md rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-inner border border-white/20">
              <BookOpen className="w-9 h-9 text-emerald-200" />
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight">GENERATOR SOAL AI</h1>
            <p className="text-emerald-100 text-xs mt-1 font-medium">Kurikulum Merdeka • 3 Paket Soal, 1 Kisi-Kisi & Materi Lengkap</p>
          </div>
          
          <form onSubmit={handleLoginSubmit} className="p-8 space-y-5">
            {loginError && (
              <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs font-bold rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <User className="w-4 h-4 text-[#0d6e52]" /> Nama Lengkap Guru
              </label>
              <input
                type="text"
                placeholder="Contoh: Hendri, S.Pd."
                value={loginData.nama_guru}
                onChange={(e) => setLoginData({ ...loginData, nama_guru: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#0d6e52] focus:ring-2 focus:ring-emerald-200 outline-none transition text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <School className="w-4 h-4 text-[#0d6e52]" /> Nama Sekolah / Satuan Pendidikan
              </label>
              <input
                type="text"
                placeholder="Contoh: SDN Cikud 2"
                value={loginData.sekolah}
                onChange={(e) => setLoginData({ ...loginData, sekolah: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#0d6e52] focus:ring-2 focus:ring-emerald-200 outline-none transition text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-[#0d6e52]" /> Nomor WhatsApp Guru (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: 081234567890"
                value={loginData.no_wa}
                onChange={(e) => setLoginData({ ...loginData, no_wa: e.target.value })}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:border-[#0d6e52] focus:ring-2 focus:ring-emerald-200 outline-none transition text-sm font-medium"
              />
              <p className="text-[11px] text-slate-500 mt-1">Digunakan untuk menerima kiriman skor otomatis dari Kuis Interaktif siswa.</p>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-[#0d6e52] hover:bg-[#09543e] text-white font-bold rounded-xl shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 text-sm"
            >
              Masuk Aplikasi
            </button>

            <p className="text-center text-xs text-slate-400 font-medium pt-2">
              Created by Hendrie_Cikud_Two
            </p>
          </form>
        </div>
      </div>
    );
  }

  let previewSoalCounter = 1;
  const filledSubMateriCount = formData.topik.filter(t => t.trim() !== '').length;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0d6e52] text-white px-5 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-sm font-bold animate-bounce">
          <CheckCircle className="w-5 h-5 text-emerald-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Navbar */}
      <header className="bg-[#0d6e52] text-white shadow-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-xl border border-white/20">
              <BookOpen className="w-6 h-6 text-emerald-200" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg leading-tight tracking-wide">APLIKASI GENERATE SOAL SD (3 PAKET)</h1>
              <p className="text-xs text-emerald-100 font-medium">{formData.nama_guru} • {formData.sekolah}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={handleBackup} className="px-3 py-2 bg-white/10 hover:bg-white/20 text-xs font-bold rounded-xl flex items-center gap-1.5 border border-white/15 transition" title="Simpan Backup Proyek">
              <Download className="w-4 h-4" /> <span className="hidden sm:inline">Backup</span>
            </button>
            <label className="px-3 py-2 bg-white/10 hover:bg-white/20 text-xs font-bold rounded-xl flex items-center gap-1.5 border border-white/15 transition cursor-pointer" title="Muat File Backup">
              <FolderOpen className="w-4 h-4" /> <span className="hidden sm:inline">Restore</span>
              <input type="file" accept=".json" onChange={handleRestore} className="hidden" />
            </label>
            <button onClick={handleLogout} className="px-3 py-2 bg-red-500/80 hover:bg-red-600 text-xs font-bold rounded-xl flex items-center gap-1.5 transition">
              <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 mt-6 space-y-6">
        
        {/* PANEL ATAS: FORM PENGATURAN & UPLOAD MATERI */}
        <div className="space-y-6">
          <form onSubmit={handleGenerate} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-emerald-50/70 border-b border-emerald-100 px-6 py-4 flex items-center justify-between">
              <h2 className="font-extrabold text-[#0d6e52] flex items-center gap-2 text-sm uppercase tracking-wider">
                <Settings className="w-4 h-4" /> Pengaturan Instrumen Soal
              </h2>
              <span className="text-xs font-bold px-2.5 py-1 bg-emerald-100 text-[#0d6e52] rounded-full">
                Fase {formData.fase} • Kelas {formData.kelas}
              </span>
            </div>

            <div className="p-6 space-y-6">
              {/* Identitas & Kurikulum */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Kelas</label>
                  <select name="kelas" value={formData.kelas} onChange={handleChange} className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-semibold bg-white focus:border-[#0d6e52] outline-none">
                    {['1', '2', '3', '4', '5', '6'].map(k => <option key={k} value={k}>Kelas {k}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Fase</label>
                  <select name="fase" value={formData.fase} onChange={handleChange} className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-semibold bg-white focus:border-[#0d6e52] outline-none">
                    <option value="A">Fase A (Kelas 1-2)</option>
                    <option value="B">Fase B (Kelas 3-4)</option>
                    <option value="C">Fase C (Kelas 5-6)</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mata Pelajaran</label>
                  <select name="mapel" value={formData.mapel} onChange={handleChange} className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-semibold bg-white focus:border-[#0d6e52] outline-none">
                    <option value="PAIBP">Pendidikan Agama Islam & Budi Pekerti (PAIBP)</option>
                    <option value="Pendidikan Pancasila">Pendidikan Pancasila</option>
                    <option value="Bahasa Indonesia">Bahasa Indonesia</option>
                    <option value="Matematika">Matematika</option>
                    <option value="IPAS">Ilmu Pengetahuan Alam dan Sosial (IPAS)</option>
                    <option value="Seni Rupa">Seni Rupa</option>
                    <option value="Seni Musik">Seni Musik</option>
                    <option value="PJOK">PJOK</option>
                    <option value="Bahasa Inggris">Bahasa Inggris</option>
                    <option value="Bahasa Sunda">Muatan Lokal (Bahasa Daerah/Sunda)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Jenis Asesmen</label>
                  <select name="jenis_asesmen" value={formData.jenis_asesmen} onChange={handleChange} className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-semibold bg-white focus:border-[#0d6e52] outline-none">
                    <option value="Asesmen Formatif">Asesmen Formatif</option>
                    <option value="Asesmen Sumatif">Asesmen Sumatif</option>
                    <option value="Sumatif Tengah Semester (STS)">Sumatif Tengah Semester (STS)</option>
                    <option value="Sumatif Akhir Semester (SAS)">Sumatif Akhir Semester (SAS)</option>
                    <option value="Sumatif Akhir Tahun (SAT)">Sumatif Akhir Tahun (SAT)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Semester</label>
                  <select name="semester" value={formData.semester} onChange={handleChange} className="w-full p-2.5 border border-slate-300 rounded-xl text-sm font-semibold bg-white focus:border-[#0d6e52] outline-none">
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Tahun Ajaran</label>
                  <input type="text" name="tahun_ajaran" value={formData.tahun_ajaran} onChange={handleChange} className="w-full p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-[#0d6e52]" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Tanggal Asesmen</label>
                  <input type="text" name="tanggal" placeholder="Contoh: 18 November 2026" value={formData.tanggal} onChange={handleChange} className="w-full p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-[#0d6e52]" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-[#0d6e52] uppercase mb-1 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" /> Nomor WhatsApp Guru (Tujuan Pengiriman Skor Siswa)
                  </label>
                  <input
                    type="text"
                    name="no_wa"
                    placeholder="Contoh: 081234567890 atau 6281234567890"
                    value={formData.no_wa}
                    onChange={handleChange}
                    className="w-full p-2.5 border border-emerald-300 bg-emerald-50/40 rounded-xl text-sm font-semibold outline-none focus:border-[#0d6e52]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Nomor ini otomatis tertanam di dalam <b>Kuis Interaktif</b> sehingga siswa langsung diarahkan ke WhatsApp Anda saat selesai mengerjakan.
                  </p>
                </div>
              </div>

              {/* Topik / Sub Materi / Tujuan Pembelajaran */}
              <div className="pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-[#0d6e52]" /> Daftar Sub Materi / Topik ({filledSubMateriCount || 1})
                  </label>
                  <button type="button" onClick={addTopik} className="text-xs font-bold text-[#0d6e52] hover:underline flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Tambah Sub Materi
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mb-2.5">
                  Jumlah bagian materi lengkap yang dibuat akan otomatis mengikuti tepat sesuai jumlah sub materi di bawah ini.
                </p>
                <div className="space-y-2">
                  {formData.topik.map((t, index) => (
                    <div key={index} className="flex gap-2 items-center">
                      <span className="text-xs font-extrabold text-[#0d6e52] bg-emerald-50 border border-emerald-200 w-7 h-10 rounded-xl flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <input
                        type="text"
                        value={t}
                        onChange={(e) => handleTopikChange(index, e.target.value)}
                        placeholder={`Masukkan sub materi / topik ke-${index + 1}...`}
                        className="flex-1 p-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-[#0d6e52]"
                      />
                      {formData.topik.length > 1 && (
                        <button type="button" onClick={() => removeTopik(index)} className="p-2.5 text-red-500 hover:bg-red-50 rounded-xl border border-red-200 transition">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* MENU UPLOAD MATERI REFERENSI */}
              <div className="pt-4 border-t border-slate-100">
                <div className="bg-emerald-50/60 border-2 border-emerald-200 rounded-2xl p-4 transition-all">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="p-2 bg-[#0d6e52] text-white rounded-xl mt-0.5 shadow-sm">
                        <FileUp className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-xs font-extrabold text-[#0d6e52] uppercase tracking-wider">
                          Menu Upload Materi Referensi
                        </h3>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                          Jadikan modul, bahan ajar, atau ringkasan materi Anda sebagai acuan utama pembuatan soal.
                        </p>
                      </div>
                    </div>

                    <label className="inline-flex items-center cursor-pointer shrink-0 mt-1">
                      <input 
                        type="checkbox" 
                        className="sr-only peer" 
                        checked={useReference} 
                        onChange={(e) => setUseReference(e.target.checked)} 
                      />
                      <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all relative peer-checked:bg-[#0d6e52]"></div>
                    </label>
                  </div>

                  {useReference && (
                    <div className="mt-4 pt-4 border-t border-emerald-200/80 space-y-3">
                      <div className="grid grid-cols-2 gap-2 bg-white p-1 rounded-xl border border-emerald-200">
                        <button
                          type="button"
                          onClick={() => setReferenceMode('upload')}
                          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            referenceMode === 'upload' 
                              ? 'bg-[#0d6e52] text-white shadow-sm' 
                              : 'text-slate-600 hover:bg-emerald-50'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" /> Upload File Materi
                        </button>
                        <button
                          type="button"
                          onClick={() => setReferenceMode('text')}
                          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                            referenceMode === 'text' 
                              ? 'bg-[#0d6e52] text-white shadow-sm' 
                              : 'text-slate-600 hover:bg-emerald-50'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" /> Tulis / Paste Teks
                        </button>
                      </div>

                      {referenceMode === 'upload' && (
                        <div>
                          {!referenceFile ? (
                            <label className="flex flex-col items-center justify-center border-2 border-dashed border-emerald-400 bg-white hover:bg-emerald-50/40 rounded-xl p-5 cursor-pointer transition text-center">
                              <Upload className="w-7 h-7 text-[#0d6e52] mb-2" />
                              <span className="text-xs font-bold text-[#0d6e52]">
                                Klik untuk memilih file materi
                              </span>
                              <span className="text-[11px] text-slate-500 mt-1">
                                Mendukung format: <b>PDF, Word (.docx), TXT</b>, atau <b>Gambar Halaman Buku</b>
                              </span>
                              <input 
                                type="file" 
                                accept=".txt,.md,.pdf,.docx,image/*" 
                                onChange={handleReferenceUpload} 
                                className="hidden" 
                              />
                            </label>
                          ) : (
                            <div className="bg-white border border-emerald-300 rounded-xl p-3.5 flex items-center justify-between gap-3 shadow-sm">
                              <div className="flex items-center gap-3 overflow-hidden">
                                <div className="p-2.5 bg-emerald-100 text-[#0d6e52] rounded-lg shrink-0">
                                  <Paperclip className="w-5 h-5" />
                                </div>
                                <div className="truncate">
                                  <p className="text-xs font-bold text-slate-800 truncate">{referenceFile.name}</p>
                                  <p className="text-[11px] text-emerald-700 font-semibold">
                                    {referenceFile.size} • Siap dijadikan referensi AI
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={clearReference}
                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg border border-red-200 transition shrink-0"
                                title="Hapus File Materi"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          {referenceMaterial && (
                            <div className="mt-3">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-[11px] font-bold text-slate-600">Isi Teks Materi Terbaca:</span>
                                <span className="text-[11px] text-emerald-700 font-semibold">{referenceMaterial.length} karakter</span>
                              </div>
                              <textarea
                                rows={4}
                                value={referenceMaterial}
                                onChange={(e) => setReferenceMaterial(e.target.value)}
                                className="w-full p-2.5 text-xs bg-white border border-emerald-200 rounded-xl outline-none focus:border-[#0d6e52]"
                                placeholder="Isi teks materi..."
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {referenceMode === 'text' && (
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="text-[11px] font-bold text-slate-700">
                              Tempelkan (Paste) Bacaan / Ringkasan Materi:
                            </label>
                            {referenceMaterial && (
                              <button
                                type="button"
                                onClick={clearReference}
                                className="text-[11px] text-red-600 font-bold hover:underline"
                              >
                                Bersihkan Teks
                              </button>
                            )}
                          </div>
                          <textarea
                            rows={6}
                            value={referenceMaterial}
                            onChange={(e) => setReferenceMaterial(e.target.value)}
                            placeholder="Salin dan tempelkan wacana, cerita, atau materi pelajaran di sini. Soal akan dibuat berdasarkan teks yang Anda masukkan..."
                            className="w-full p-3 text-xs bg-white border border-emerald-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-200 focus:border-[#0d6e52] leading-relaxed"
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Karakter: <b>{referenceMaterial.length}</b> • AI akan mengutamakan fakta dari teks ini.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Parameter Bentuk & Jumlah Soal */}
              <div className="pt-4 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 flex items-center gap-1.5">
                  <ListChecks className="w-4 h-4 text-[#0d6e52]" /> Distribusi Bentuk & Level Soal (Per Paket)
                </label>
                <p className="text-[11px] text-slate-500 mb-3">
                  Sistem otomatis menyusun <b>3 Paket Soal berbeda (Paket A, B, C)</b> dari <b>1 Kisi-Kisi</b> yang sama.
                </p>

                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Level Kognitif</label>
                    <select name="level_kognitif" value={formData.level_kognitif} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded-xl text-xs font-bold bg-white">
                      <option value="Campuran">Campuran (L1, L2, L3)</option>
                      <option value="L1 (Pemahaman/C1-C2)">Dominan L1 (C1-C2)</option>
                      <option value="L2 (Penerapan/C3)">Dominan L2 (C3)</option>
                      <option value="L3 (Penalaran/HOTS/C4-C6)">Dominan HOTS (C4-C6)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Ukuran Kertas Cetak</label>
                    <select name="ukuran_kertas" value={formData.ukuran_kertas} onChange={handleChange} className="w-full p-2 border border-slate-300 rounded-xl text-xs font-bold bg-white">
                      <option value="A4">Kertas A4</option>
                      <option value="F4">Kertas F4 / Folio</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-600">Pilihan Ganda</label>
                    <input type="number" min="0" max="50" name="pg" value={formData.pg} onChange={handleChange} className="w-full mt-1 p-1.5 border border-slate-300 rounded-lg text-sm font-bold text-center" />
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-600">PG Kompleks</label>
                    <input type="number" min="0" max="30" name="pg_kompleks" value={formData.pg_kompleks} onChange={handleChange} className="w-full mt-1 p-1.5 border border-slate-300 rounded-lg text-sm font-bold text-center" />
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-600">Menjodohkan</label>
                    <input type="number" min="0" max="20" name="menjodohkan" value={formData.menjodohkan} onChange={handleChange} className="w-full mt-1 p-1.5 border border-slate-300 rounded-lg text-sm font-bold text-center" />
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-600">Isian Singkat</label>
                    <input type="number" min="0" max="30" name="isian" value={formData.isian} onChange={handleChange} className="w-full mt-1 p-1.5 border border-slate-300 rounded-lg text-sm font-bold text-center" />
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-600">Uraian / Essay</label>
                    <input type="number" min="0" max="20" name="uraian" value={formData.uraian} onChange={handleChange} className="w-full mt-1 p-1.5 border border-slate-300 rounded-lg text-sm font-bold text-center" />
                  </div>
                </div>
              </div>

              {/* Pengaturan Kop Sekolah */}
              <div className="pt-4 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <ImagePlus className="w-4 h-4 text-[#0d6e52]" /> Kop Surat Sekolah (Opsional)
                </label>
                {!kopImage ? (
                  <label className="flex items-center justify-center gap-2 p-3 border border-dashed border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer text-xs font-semibold text-slate-600">
                    <Upload className="w-4 h-4 text-[#0d6e52]" /> Upload Gambar Kop Surat
                    <input type="file" accept="image/*" onChange={handleKopUpload} className="hidden" />
                  </label>
                ) : (
                  <div className="space-y-2">
                    <img src={kopImage} alt="Preview Kop" className="w-full h-16 object-contain border rounded-lg p-1 bg-white" />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                        <input type="checkbox" checked={showKop} onChange={(e) => setShowKop(e.target.checked)} className="rounded text-[#0d6e52]" />
                        Tampilkan Kop pada Cetak/Word
                      </label>
                      <button type="button" onClick={removeKopImage} className="text-xs text-red-600 font-bold hover:underline">Hapus Kop</button>
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 bg-[#0d6e52] hover:bg-[#09543e] disabled:opacity-60 text-white font-extrabold rounded-xl shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 text-sm"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>{loadingStep || 'Menyusun 3 Paket Soal & Kisi-Kisi...'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    <span>Generate Materi + 1 Kisi-Kisi + 3 Paket Soal</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* PANEL BAWAH: HASIL GENERATE SOAL & KISI-KISI */}
        <div id="hasil-generate" className="w-full">
          {!resultData && !isLoading && (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
              <div className="w-16 h-16 bg-emerald-50 text-[#0d6e52] rounded-2xl flex items-center justify-center mx-auto mb-4">
                <FileText className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-800">Belum Ada Soal yang Dibuat</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
                Silakan atur identitas mata pelajaran, tambahkan daftar <b>Sub Materi</b> (atau unggah referensi), lalu klik tombol <b>Generate</b> untuk menghasilkan materi lengkap terstruktur, 1 kisi-kisi, dan 3 paket soal berbeda (Paket A, B, C).
              </p>
            </div>
          )}

          {isLoading && (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm space-y-4">
              <Loader2 className="w-12 h-12 text-[#0d6e52] animate-spin mx-auto" />
              <div>
                <h3 className="text-base font-extrabold text-slate-800">{loadingStep || 'AI Sedang Merancang Instrumen Soal...'}</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                  Menyusun materi pembelajaran terstruktur sesuai jumlah sub materi, 1 kisi-kisi acuan, serta 3 variasi paket soal (Paket A, Paket B, Paket C) yang berbeda satu sama lain.
                </p>
              </div>
            </div>
          )}

          {resultData && (
            <div className="space-y-4">
              {/* Action Toolbar */}
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 space-y-3 sticky top-16 z-30">
                {/* Baris 1: Navigasi Bagian & Pilihan Paket A / B / C */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button onClick={() => scrollToSection('sec-materi')} className="px-3 py-1.5 bg-[#0d6e52] hover:bg-[#09543e] text-white text-xs font-bold rounded-lg transition flex items-center gap-1 shadow-sm">
                      <BookOpen className="w-3.5 h-3.5" /> Materi
                    </button>
                    <button onClick={() => scrollToSection('sec-kisi')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition">Kisi-Kisi</button>
                    <button onClick={() => scrollToSection('sec-soal')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition">Naskah Soal</button>
                    <button onClick={() => scrollToSection('sec-kunci')} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg transition">Kunci</button>
                    <button onClick={() => scrollToSection('sec-penskoran')} className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold rounded-lg transition flex items-center gap-1">
                      <Calculator className="w-3.5 h-3.5" /> Pedoman Penskoran
                    </button>
                  </div>

                  {/* Selector 3 Paket Soal */}
                  {resultData.paket_soal && (
                    <div className="flex items-center gap-1 bg-emerald-50 p-1 rounded-xl border border-emerald-200">
                      <span className="text-[11px] font-extrabold text-[#0d6e52] px-2 uppercase">Pilih Paket:</span>
                      {PAKET_LIST.map((pKey) => (
                        <button
                          key={pKey}
                          type="button"
                          onClick={() => {
                            setActivePaket(pKey);
                            setEditingQuestion(null);
                            showNotice(`Menampilkan Naskah & Kunci Paket ${pKey}`);
                          }}
                          className={`px-3 py-1 rounded-lg text-xs font-extrabold transition ${
                            activePaket === pKey
                              ? 'bg-[#0d6e52] text-white shadow-sm'
                              : 'text-[#0d6e52] hover:bg-emerald-100'
                          }`}
                        >
                          Paket {pKey}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Baris 2: Tombol Ekspor & Cetak */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button onClick={handlePrint} className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition">
                    <Printer className="w-4 h-4" /> Cetak Paket {activePaket}
                  </button>
                  <button onClick={() => handleExportWord(false)} className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition">
                    <FileDown className="w-4 h-4" /> Word (Paket {activePaket})
                  </button>
                  {resultData.paket_soal && (
                    <button onClick={() => handleExportWord(true)} className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition">
                      <Copy className="w-4 h-4" /> Word (Semua 3 Paket)
                    </button>
                  )}
                  <button onClick={handleExportHTML} className="px-3 py-2 bg-[#0d6e52] hover:bg-[#09543e] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-sm transition">
                    <Share2 className="w-4 h-4" /> Kuis Paket {activePaket}
                  </button>
                </div>
              </div>

              {/* AREA CETAK / PRATINJAU */}
              <div id="print-area" className="bg-white p-6 sm:p-10 print:p-0 rounded-2xl shadow-sm border border-slate-200 print:border-none print:shadow-none space-y-12" style={{ fontFamily: soalFontFamily, fontSize: soalFontSize }}>
                
                {/* 0. MATERI PEMBELAJARAN LENGKAP & TERSTRUKTUR */}
                {resultData.materi_pembelajaran && (
                  <section id="sec-materi" className="space-y-6">
                    {showKop && kopImage && (
                      <div className="kop-header-wrap mb-4 mt-0 pt-0">
                        <div className="kop-img-box mb-3 mt-0 pt-0 text-center border-b-2 border-black pb-1.5 leading-none">
                          <img src={kopImage} alt="Kop Sekolah" className="w-full max-h-32 mx-auto object-contain block mt-0 pt-0 align-top" />
                        </div>
                      </div>
                    )}

                    <div className="bg-emerald-50/40 border-2 border-emerald-200 rounded-2xl p-6 print:border-none print:p-0 print:bg-transparent">
                      <h3 className="text-xl font-extrabold text-center text-[#0d6e52] print:text-black uppercase tracking-wide mb-4">
                        {resultData.materi_pembelajaran.judul || `Materi ${resultData.identitas.mapel}`}
                      </h3>

                      {resultData.materi_pembelajaran.pengantar && (
                        <p className="text-justify leading-relaxed mb-6 text-slate-800 bg-white p-4 rounded-xl border border-emerald-100 print:border-none print:p-0">
                          {formatRichText(resultData.materi_pembelajaran.pengantar)}
                        </p>
                      )}

                      <div className="space-y-8">
                        {(resultData.materi_pembelajaran.sub_materi || []).map((sub, idx) => (
                          <div key={idx} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm print:border print:border-black print:shadow-none">
                            <h4 className="font-bold text-base text-[#0d6e52] print:text-black mb-3 border-b-2 border-emerald-100 print:border-black pb-2">
                              {String.fromCharCode(65 + idx)}. {formatRichText(sub.sub_judul)}
                            </h4>

                            {/* Gambar Ilustrasi Materi Relevan */}
                            {renderImageBlock('materi', idx, sub.gambar, 'MATERI')}

                            {/* Penjelasan Konsep Utama */}
                            {(sub.penjelasan_konsep || sub.uraian) && (
                              <p className="text-justify leading-relaxed mt-3 whitespace-pre-line">
                                {formatRichText(sub.penjelasan_konsep || sub.uraian)}
                              </p>
                            )}

                            {/* Uraian Rinci Terstruktur */}
                            {Array.isArray(sub.uraian_rinci) && sub.uraian_rinci.length > 0 && (
                              <div className="mt-4 space-y-3">
                                {sub.uraian_rinci.map((bag, bIdx) => (
                                  <div key={bIdx} className="pl-3 border-l-4 border-emerald-300 print:border-black no-break break-inside-avoid">
                                    <h5 className="font-bold text-slate-800 print:text-black">
                                      {idx + 1}.{bIdx + 1} {formatRichText(bag.judul_bagian)}
                                    </h5>
                                    <p className="text-justify leading-relaxed mt-1 whitespace-pre-line">
                                      {formatRichText(bag.isi)}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Contoh Konkret / Penerapan */}
                            {Array.isArray(sub.contoh_konkret) && sub.contoh_konkret.length > 0 && (
                              <div className="mt-4 bg-amber-50/70 p-4 rounded-xl border border-amber-200 print:bg-transparent print:border-black no-break break-inside-avoid">
                                <p className="font-bold text-xs uppercase tracking-wider text-amber-800 print:text-black mb-2">
                                  Contoh Penerapan & Ilustrasi Nyata:
                                </p>
                                <ol className="list-decimal list-inside space-y-1.5">
                                  {sub.contoh_konkret.map((cth, cIdx) => (
                                    <li key={cIdx} className="leading-relaxed text-justify">{formatRichText(cth)}</li>
                                  ))}
                                </ol>
                              </div>
                            )}

                            {/* Poin-Poin Penting */}
                            {sub.poin_penting && sub.poin_penting.length > 0 && (
                              <div className="mt-4 bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 print:bg-transparent print:border-black no-break break-inside-avoid">
                                <p className="font-bold text-xs uppercase tracking-wider text-[#0d6e52] print:text-black mb-2">
                                  Poin-Poin Penting:
                                </p>
                                <ul className="list-disc list-inside space-y-1">
                                  {sub.poin_penting.map((pt, pIdx) => (
                                    <li key={pIdx} className="leading-relaxed">{formatRichText(pt)}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {resultData.materi_pembelajaran.rangkuman && (
                        <div className="mt-8 p-5 bg-[#0d6e52] text-white rounded-xl no-break break-inside-avoid print:bg-transparent print:text-black print:border-2 print:border-black">
                          <h4 className="font-extrabold text-sm uppercase tracking-wider mb-1 flex items-center gap-2">
                            <BookOpen className="w-4 h-4 print:hidden" /> Rangkuman Materi
                          </h4>
                          <p className="text-justify leading-relaxed text-sm print:text-base">
                            {formatRichText(resultData.materi_pembelajaran.rangkuman)}
                          </p>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* 1. KISI-KISI SOAL (1 Kisi-Kisi untuk Paket A, B, C) */}
                {resultData.kisi_kisi && resultData.kisi_kisi.length > 0 && (
                  <section id="sec-kisi" className={resultData.materi_pembelajaran ? "break-before-page pt-6 border-t-2 border-dashed border-slate-200 print:border-none print:pt-0" : ""}>
                    {renderIdentitasHeader('KISI-KISI PENULISAN SOAL (PAKET A, B, C)', false)}
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-black text-sm">
                        <thead>
                          <tr className="bg-slate-100 break-inside-avoid">
                            <th className="border border-black p-2 w-12 text-center">No</th>
                            <th className="border border-black p-2 text-left">Materi</th>
                            <th className="border border-black p-2 text-left">Indikator Soal</th>
                            <th className="border border-black p-2 w-24 text-center">Level</th>
                            <th className="border border-black p-2 w-36 text-center">Bentuk Soal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {resultData.kisi_kisi.map((k, i) => (
                            <tr key={i} className="break-inside-avoid">
                              <td className="border border-black p-2 text-center font-bold">{k.no}</td>
                              <td className="border border-black p-2">{k.materi}</td>
                              <td className="border border-black p-2">{k.indikator}</td>
                              <td className="border border-black p-2 text-center">{k.level_kognitif}</td>
                              <td className="border border-black p-2 text-center">{k.bentuk_soal}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {/* 2. NASKAH SOAL (PAKET AKTIF) */}
                {currentSoal && (
                  <section id="sec-soal" className="break-before-page pt-6 border-t-2 border-dashed border-slate-200 print:border-none print:pt-0">
                    {renderIdentitasHeader('', true, activePaket)}

                    <div className="space-y-8">
                      {/* I. Pilihan Ganda */}
                      {currentSoal.pilihan_ganda?.length > 0 && (
                        <div>
                          <h3 className="font-bold uppercase mb-1">I. Pilihan Ganda</h3>
                          <p className="italic mb-4">Berilah tanda silang (X) pada huruf A, B, C, atau D di depan jawaban yang paling tepat!</p>
                          <div className="space-y-5">
                            {currentSoal.pilihan_ganda.map((item, idx) => {
                              const currentNo = previewSoalCounter++;
                              const isEditing = editingQuestion?.category === 'pilihan_ganda' && editingQuestion?.index === idx && editingQuestion?.paket === activePaket;
                              return (
                                <div key={idx} className="question-block no-break break-inside-avoid">
                                  {isEditing ? renderEditForm() : (
                                    <div className="flex items-start gap-2 group">
                                      <span className="font-bold min-w-[24px]">{currentNo}.</span>
                                      <div className="flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="text-justify leading-relaxed">{formatRichText(item.soal)}</p>
                                          <button
                                            type="button"
                                            onClick={() => startEdit('pilihan_ganda', idx, item)}
                                            className="print-hidden opacity-80 group-hover:opacity-100 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-[#0d6e52] border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 transition"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" /> Edit
                                          </button>
                                        </div>
                                        {renderImageBlock('pilihan_ganda', idx, item.gambar, activePaket)}
                                        <div className="mt-2 space-y-1 pl-1">
                                          {Object.entries(item.opsi || {}).map(([key, val]) => (
                                            <div key={key} className="flex items-start gap-2">
                                              <span className="font-semibold min-w-[20px]">{key}.</span>
                                              <span>{formatRichText(val)}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* II. Pilihan Ganda Kompleks */}
                      {currentSoal.pg_kompleks?.length > 0 && (
                        <div>
                          <h3 className="font-bold uppercase mb-1">II. Pilihan Ganda Kompleks</h3>
                          <p className="italic mb-4">Berilah tanda centang (✓) pada kotak pernyataan yang benar! (Jawaban benar dapat lebih dari satu)</p>
                          <div className="space-y-5">
                            {currentSoal.pg_kompleks.map((item, idx) => {
                              const currentNo = previewSoalCounter++;
                              const isEditing = editingQuestion?.category === 'pg_kompleks' && editingQuestion?.index === idx && editingQuestion?.paket === activePaket;
                              return (
                                <div key={idx} className="question-block no-break break-inside-avoid">
                                  {isEditing ? renderEditForm() : (
                                    <div className="flex items-start gap-2 group">
                                      <span className="font-bold min-w-[24px]">{currentNo}.</span>
                                      <div className="flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="text-justify leading-relaxed">{formatRichText(item.soal)}</p>
                                          <button
                                            type="button"
                                            onClick={() => startEdit('pg_kompleks', idx, item)}
                                            className="print-hidden opacity-80 group-hover:opacity-100 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-[#0d6e52] border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 transition"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" /> Edit
                                          </button>
                                        </div>
                                        {renderImageBlock('pg_kompleks', idx, item.gambar, activePaket)}
                                        <div className="mt-2 space-y-1.5 pl-1">
                                          {(item.opsi || []).map((opt, i) => (
                                            <div key={i} className="flex items-start gap-2.5">
                                              <span className="inline-block w-4 h-4 border border-black mt-1 shrink-0"></span>
                                              <span>{formatRichText(opt)}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* III. Menjodohkan (Digabung dalam 1 kesatuan utuh + 1 jawaban pengecoh di lajur kanan) */}
                      {currentSoal.menjodohkan?.length > 0 && (() => {
                        const items = currentSoal.menjodohkan;
                        const pilihanKanan = (Array.isArray(currentSoal.menjodohkan_pilihan_kanan) && currentSoal.menjodohkan_pilihan_kanan.length > 0)
                          ? currentSoal.menjodohkan_pilihan_kanan
                          : [...items.map(it => it.kanan), ...(currentSoal.pengecoh_menjodohkan ? [currentSoal.pengecoh_menjodohkan] : [])];
                        const maxLen = Math.max(items.length, pilihanKanan.length);
                        const startNo = previewSoalCounter;
                        previewSoalCounter += items.length;
                        const isEditing = editingQuestion?.category === 'menjodohkan' && editingQuestion?.paket === activePaket;

                        return (
                          <div className="question-block no-break break-inside-avoid">
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <h3 className="font-bold uppercase">III. Menjodohkan</h3>
                              {!isEditing && (
                                <button
                                  type="button"
                                  onClick={() => startEdit('menjodohkan', 0, {
                                    items: items.map(it => ({
                                      kiri: it.kiri || it.soal || '',
                                      kanan: it.kanan || '',
                                      pembahasan: it.pembahasan || ''
                                    })),
                                    pengecoh: currentSoal.pengecoh_menjodohkan || ''
                                  })}
                                  className="print-hidden px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-[#0d6e52] border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 transition"
                                >
                                  <Edit3 className="w-3.5 h-3.5" /> Edit Menjodohkan
                                </button>
                              )}
                            </div>
                            <p className="italic mb-4">
                              Tariklah garis untuk menghubungkan setiap pernyataan di lajur kiri dengan satu pasangan jawaban yang tepat di lajur kanan! (Terdapat 1 jawaban pengecoh)
                            </p>

                            {isEditing ? renderEditForm() : (
                              <table className="w-full border-collapse mt-2 no-break break-inside-avoid">
                                <tbody>
                                  {Array.from({ length: maxLen }).map((_, rowIdx) => {
                                    const leftItem = items[rowIdx];
                                    const rightText = pilihanKanan[rowIdx];
                                    return (
                                      <tr key={rowIdx} className="no-break break-inside-avoid">
                                        {leftItem ? (
                                          <>
                                            <td className="border border-black p-2 w-10 text-center font-bold">
                                              {startNo + rowIdx}.
                                            </td>
                                            <td className="border border-black p-2 w-[36%]">
                                              {formatRichText(leftItem.kiri || leftItem.soal)}
                                            </td>
                                            <td className="border border-black p-2 w-8 text-center font-bold">●</td>
                                          </>
                                        ) : (
                                          <td colSpan={3} className="no-border-cell border-none p-2"></td>
                                        )}

                                        <td className="no-border-cell border-none w-[12%]"></td>

                                        {rightText ? (
                                          <>
                                            <td className="border border-black p-2 w-8 text-center font-bold">●</td>
                                            <td className="border border-black p-2 w-10 text-center font-bold">
                                              {String.fromCharCode(65 + rowIdx)}.
                                            </td>
                                            <td className="border border-black p-2 w-[34%]">
                                              {formatRichText(rightText)}
                                            </td>
                                          </>
                                        ) : (
                                          <td colSpan={3} className="no-border-cell border-none p-2"></td>
                                        )}
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            )}
                          </div>
                        );
                      })()}

                      {/* IV. Isian Singkat */}
                      {currentSoal.isian?.length > 0 && (
                        <div>
                          <h3 className="font-bold uppercase mb-1">IV. Isian Singkat</h3>
                          <p className="italic mb-4">Isilah titik-titik di bawah ini dengan jawaban yang singkat dan tepat!</p>
                          <div className="space-y-5">
                            {currentSoal.isian.map((item, idx) => {
                              const currentNo = previewSoalCounter++;
                              const isEditing = editingQuestion?.category === 'isian' && editingQuestion?.index === idx && editingQuestion?.paket === activePaket;
                              return (
                                <div key={idx} className="question-block no-break break-inside-avoid">
                                  {isEditing ? renderEditForm() : (
                                    <div className="flex items-start gap-2 group">
                                      <span className="font-bold min-w-[24px]">{currentNo}.</span>
                                      <div className="flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="text-justify leading-relaxed">{formatRichText(item.soal)}</p>
                                          <button
                                            type="button"
                                            onClick={() => startEdit('isian', idx, item)}
                                            className="print-hidden opacity-80 group-hover:opacity-100 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-[#0d6e52] border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 transition"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" /> Edit
                                          </button>
                                        </div>
                                        {renderImageBlock('isian', idx, item.gambar, activePaket)}
                                        <p className="mt-2 font-medium">Jawab: ........................................................................................</p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* V. Uraian */}
                      {currentSoal.uraian?.length > 0 && (
                        <div>
                          <h3 className="font-bold uppercase mb-1">V. Uraian</h3>
                          <p className="italic mb-4">Jawablah pertanyaan-pertanyaan di bawah ini dengan jelas dan benar!</p>
                          <div className="space-y-6">
                            {currentSoal.uraian.map((item, idx) => {
                              const currentNo = previewSoalCounter++;
                              const isEditing = editingQuestion?.category === 'uraian' && editingQuestion?.index === idx && editingQuestion?.paket === activePaket;
                              return (
                                <div key={idx} className="question-block no-break break-inside-avoid">
                                  {isEditing ? renderEditForm() : (
                                    <div className="flex items-start gap-2 group">
                                      <span className="font-bold min-w-[24px]">{currentNo}.</span>
                                      <div className="flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="text-justify leading-relaxed">{formatRichText(item.soal)}</p>
                                          <button
                                            type="button"
                                            onClick={() => startEdit('uraian', idx, item)}
                                            className="print-hidden opacity-80 group-hover:opacity-100 px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-[#0d6e52] border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 transition"
                                          >
                                            <Edit3 className="w-3.5 h-3.5" /> Edit
                                          </button>
                                        </div>
                                        {renderImageBlock('uraian', idx, item.gambar, activePaket)}
                                        <div className="mt-2 space-y-2">
                                          <p>Jawab: ........................................................................................................................</p>
                                          <p>....................................................................................................................................</p>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Pratinjau Footer Cetak (Hanya tampil di layar; saat cetak ditangani otomatis oleh @page di setiap halaman) */}
                    <div className="print-hidden mt-8 pt-2 border-t border-slate-400 flex items-center justify-between text-xs text-slate-600 font-sans">
                      <span>{getSoalFooterText(activePaket)}</span>
                      <span>Halaman 1</span>
                    </div>
                  </section>
                )}

                {/* 3. KUNCI JAWABAN & PEMBAHASAN (PAKET AKTIF) */}
                {currentSoal && (
                  <section id="sec-kunci" className="break-before-page pt-6 border-t-2 border-dashed border-slate-200 print:border-none print:pt-0">
                    {renderIdentitasHeader('KUNCI JAWABAN & PEMBAHASAN', false, activePaket)}
                    <div className="space-y-3">
                      {(() => {
                        let kunciNo = 1;
                        const categories = [
                          { key: 'pilihan_ganda', label: 'Pilihan Ganda' },
                          { key: 'pg_kompleks', label: 'PG Kompleks' },
                          { key: 'menjodohkan', label: 'Menjodohkan' },
                          { key: 'isian', label: 'Isian Singkat' },
                          { key: 'uraian', label: 'Uraian' }
                        ];
                        return categories.map(cat => {
                          const list = currentSoal?.[cat.key] || [];
                          if (list.length === 0) return null;
                          return (
                            <div key={cat.key} className="space-y-2">
                              <h4 className="font-bold text-[#0d6e52] print:text-black uppercase mt-4">{cat.label}</h4>
                              {list.map((item, idx) => {
                                const no = kunciNo++;
                                let kunciText = cat.key === 'menjodohkan'
                                  ? (item.kunci_pasangan || `${item.jawaban || '-'} (${item.kanan || ''})`)
                                  : (item.jawaban || item.kunci_pasangan || '-');
                                if (Array.isArray(kunciText)) kunciText = kunciText.join(', ');
                                return (
                                  <div key={idx} className="p-3 bg-emerald-50/50 border-l-4 border-[#0d6e52] rounded-r-xl no-break break-inside-avoid print:bg-transparent print:border-black">
                                    <p className="font-bold">No. {no} — Kunci: <span className="text-[#0d6e52] print:text-black">{formatRichText(kunciText)}</span></p>
                                    {item.pembahasan && (
                                      <p className="text-slate-700 print:text-black mt-1 text-justify"><b>Pembahasan:</b> {formatRichText(item.pembahasan)}</p>
                                    )}
                                  </div>
                                );
                              })}
                              {cat.key === 'menjodohkan' && currentSoal?.pengecoh_menjodohkan && (
                                <div className="p-3 bg-amber-50/70 border-l-4 border-amber-500 rounded-r-xl no-break break-inside-avoid print:bg-transparent print:border-black">
                                  <p className="font-bold text-amber-900 print:text-black">
                                    Jawaban Pengecoh (Tidak Berpasangan):{' '}
                                    <span>
                                      {currentSoal.pengecoh_huruf
                                        ? `${currentSoal.pengecoh_huruf} (${formatRichText(currentSoal.pengecoh_menjodohkan)})`
                                        : formatRichText(currentSoal.pengecoh_menjodohkan)}
                                    </span>
                                  </p>
                                </div>
                              )}
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </section>
                )}

                {/* 4. PEDOMAN PENSKORAN & RUBRIK PENILAIAN */}
                {currentSoal && (() => {
                  const { rows, totalSoal, totalMaxScore } = getScoringSummary(currentSoal);
                  if (rows.length === 0) return null;
                  return (
                    <section id="sec-penskoran" className="break-before-page pt-6 border-t-2 border-dashed border-slate-200 print:border-none print:pt-0 space-y-6">
                      {renderIdentitasHeader('PEDOMAN PENSKORAN (PAKET A, B, C)', false)}

                      {/* Panel Info Edit Bobot (Hanya tampil di layar) */}
                      <div className="print-hidden bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 font-sans">
                        <div className="flex items-center gap-2 font-semibold">
                          <Calculator className="w-4 h-4 text-amber-700 shrink-0" />
                          <span>Anda dapat mengubah angka <b>Bobot / Soal</b> langsung pada tabel di bawah; Total Skor Maksimal dan Rumus Nilai otomatis diperbarui.</span>
                        </div>
                      </div>

                      {/* A. Tabel Rekapitulasi Bobot & Skor Maksimal */}
                      <div>
                        <h3 className="font-bold uppercase mb-2 text-[#0d6e52] print:text-black">A. Rekapitulasi Bobot dan Skor Maksimal</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-black text-sm">
                            <thead>
                              <tr className="bg-slate-100 break-inside-avoid">
                                <th className="border border-black p-2 w-10 text-center">No</th>
                                <th className="border border-black p-2 text-left">Bentuk Soal</th>
                                <th className="border border-black p-2 w-28 text-center">Nomor Soal</th>
                                <th className="border border-black p-2 w-24 text-center">Jumlah Soal</th>
                                <th className="border border-black p-2 w-28 text-center">Bobot / Soal</th>
                                <th className="border border-black p-2 w-28 text-center">Skor Maksimal</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((r, idx) => (
                                <tr key={r.key} className="break-inside-avoid">
                                  <td className="border border-black p-2 text-center font-bold">{idx + 1}</td>
                                  <td className="border border-black p-2 font-semibold">{r.romawi}. {r.label}</td>
                                  <td className="border border-black p-2 text-center">{r.range}</td>
                                  <td className="border border-black p-2 text-center">{r.count}</td>
                                  <td className="border border-black p-2 text-center">
                                    <input
                                      type="number"
                                      min="1"
                                      max="100"
                                      value={r.weight}
                                      onChange={(e) => handleWeightChange(r.key, e.target.value)}
                                      className="print-hidden w-16 p-1 text-center font-bold border border-emerald-400 rounded-lg bg-emerald-50/50 outline-none focus:ring-2 focus:ring-emerald-300"
                                    />
                                    <span className="hidden print:inline font-bold">{r.weight}</span>
                                  </td>
                                  <td className="border border-black p-2 text-center font-bold">{r.maxScore}</td>
                                </tr>
                              ))}
                              <tr className="bg-emerald-50 print:bg-slate-100 font-bold break-inside-avoid">
                                <td colSpan={3} className="border border-black p-2 text-center uppercase">Total Keseluruhan</td>
                                <td className="border border-black p-2 text-center">{totalSoal} Soal</td>
                                <td className="border border-black p-2 text-center">-</td>
                                <td className="border border-black p-2 text-center text-[#0d6e52] print:text-black">{totalMaxScore}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* B. Rubrik & Kriteria Penskoran per Bentuk Soal yang Relevan */}
                      <div className="space-y-4">
                        <h3 className="font-bold uppercase text-[#0d6e52] print:text-black">B. Rubrik dan Kriteria Penskoran per Bentuk Soal</h3>
                        {rows.map((r) => {
                          const criteria = getRubrikCriteria(r.key, r.weight);
                          return (
                            <div key={r.key} className="no-break break-inside-avoid">
                              <p className="font-bold mb-1.5">
                                {r.romawi}. {r.label} <span className="font-normal text-slate-600 print:text-black">(Nomor {r.range} • Bobot Maksimal: {r.weight} poin/soal)</span>
                              </p>
                              <table className="w-full border-collapse border border-black text-sm">
                                <thead>
                                  <tr className="bg-slate-100">
                                    <th className="border border-black p-1.5 w-24 text-center">Skor</th>
                                    <th className="border border-black p-1.5 text-left">Kriteria Penilaian</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {criteria.map((c, cIdx) => (
                                    <tr key={cIdx}>
                                      <td className="border border-black p-1.5 text-center font-bold">{c.skor}</td>
                                      <td className="border border-black p-1.5">{c.ket}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          );
                        })}
                      </div>

                      {/* C. Rumus Pengolahan Nilai Akhir */}
                      <div className="no-break break-inside-avoid">
                        <h3 className="font-bold uppercase mb-2 text-[#0d6e52] print:text-black">C. Rumus Pengolahan Nilai Akhir</h3>
                        <div className="p-4 bg-emerald-50/70 border-2 border-[#0d6e52] rounded-xl text-center font-bold print:bg-transparent print:border-black">
                          <div className="text-base">
                            Nilai Akhir = ( Jumlah Skor Perolehan ÷ {totalMaxScore} ) × 100
                          </div>
                        </div>
                      </div>

                      {/* D. Kriteria Ketercapaian Tujuan Pembelajaran (KKTP) */}
                      <div className="no-break break-inside-avoid">
                        <h3 className="font-bold uppercase mb-2 text-[#0d6e52] print:text-black">D. Interval Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</h3>
                        <table className="w-full border-collapse border border-black text-sm">
                          <thead>
                            <tr className="bg-slate-100">
                              <th className="border border-black p-2 w-28 text-center">Interval Nilai</th>
                              <th className="border border-black p-2 w-44 text-center">Kategori / Predikat</th>
                              <th className="border border-black p-2 text-left">Tindak Lanjut Pembelajaran</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-black p-2 text-center font-bold">86 – 100</td>
                              <td className="border border-black p-2 text-center font-semibold">Sangat Baik (Mahir)</td>
                              <td className="border border-black p-2">Sudah mencapai ketuntasan secara optimal; diberikan program pengayaan atau tantangan lanjutan.</td>
                            </tr>
                            <tr>
                              <td className="border border-black p-2 text-center font-bold">66 – 85</td>
                              <td className="border border-black p-2 text-center font-semibold">Baik (Tercapai)</td>
                              <td className="border border-black p-2">Sudah mencapai ketuntasan tujuan pembelajaran; tidak perlu remedial.</td>
                            </tr>
                            <tr>
                              <td className="border border-black p-2 text-center font-bold">41 – 65</td>
                              <td className="border border-black p-2 text-center font-semibold">Cukup (Perlu Penguatan)</td>
                              <td className="border border-black p-2">Belum mencapai ketuntasan; diberikan remedial pada indikator soal yang belum dikuasai.</td>
                            </tr>
                            <tr>
                              <td className="border border-black p-2 text-center font-bold">0 – 40</td>
                              <td className="border border-black p-2 text-center font-semibold">Perlu Bimbingan</td>
                              <td className="border border-black p-2">Belum mencapai ketuntasan; diperlukan bimbingan intensif dan remedial menyeluruh.</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </section>
                  );
                })()}

              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}