import React, { useState, useRef, useEffect } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  X,
  UploadCloud,
  Camera,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ScanLine,
  RefreshCw,
  AlertTriangle,
  Clock,
  Tag,
  GitMerge,
  Plus,
  Image as ImageIcon,
  FileUp,
  Loader2,
} from 'lucide-react';
import {
  CategoryType,
  SecurityLevel,
  SchoolDoc,
  DeadlineItem,
  ImportanceLevel,
  DuplicateCandidate,
  BackupStatusInfo,
} from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDocumentAdded: (newDoc: SchoolDoc, isUpdate?: boolean, backupStatus?: BackupStatusInfo) => void;
}

export const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({
  isOpen,
  onClose,
  onDocumentAdded,
}) => {
  const [sourceMode, setSourceMode] = useState<'upload' | 'camera'>('upload');

  // Document metadata form
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryType>('学年経営');
  const [securityLevel, setSecurityLevel] = useState<SecurityLevel>('全校共有');
  const [importance, setImportance] = useState<ImportanceLevel>('通常');
  const [department, setDepartment] = useState('');
  const [receivedFrom, setReceivedFrom] = useState('');
  const [author, setAuthor] = useState('');
  const [rawText, setRawText] = useState('');

  // Custom deadline editor state
  const [customDeadlines, setCustomDeadlines] = useState<DeadlineItem[]>([]);
  const [newDeadlineLabel, setNewDeadlineLabel] = useState('提出期限');
  const [newDeadlineDate, setNewDeadlineDate] = useState('');
  const [newDeadlineType, setNewDeadlineType] = useState<DeadlineItem['type']>('提出期限');
  const [newDeadlineUrgency, setNewDeadlineUrgency] = useState<DeadlineItem['urgency']>('近日');

  // Camera & OCR state
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bodyScrollRef = useRef<HTMLDivElement>(null);
  const [wasCameraCapture, setWasCameraCapture] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrEngineNotice, setOcrEngineNotice] = useState<string | null>(null);
  const [ocrImagePreview, setOcrImagePreview] = useState<string | null>(null);
  const [documentFileType, setDocumentFileType] = useState<SchoolDoc['fileType']>('pdf');
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [pendingSourceUpload, setPendingSourceUpload] = useState<{
    document: SchoolDoc;
    isUpdate?: boolean;
    backupStatus?: BackupStatusInfo;
  } | null>(null);

  // Analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{
    piiResult: {
      maskedText: string;
      detectedCount: number;
      items: { type: string; original: string; masked: string }[];
    };
    deadlines: DeadlineItem[];
    importance: ImportanceLevel;
    importanceReason: string;
    autoTags: string[];
    summary: string;
    aiSummaryPoints: string[];
    duplicates: DuplicateCandidate[];
  } | null>(null);

  // Editable auto-tags
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');
  const [duplicateAlert, setDuplicateAlert] = useState<DuplicateCandidate[] | null>(null);



  const startCamera = async () => {
    try {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera API unavailable');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch {
      setCameraError(
        'カメラの起動に失敗しました。カメラ利用権限を許可するか、画像ファイルアップロード・テキスト入力をご利用ください。'
      );
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (isOpen && sourceMode === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [sourceMode, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setSaveError(null);
      setDocumentFileType('pdf');
      setDuplicateAlert(null);
      setOcrError(null);
    }
  }, [isOpen]);

  const runImageOcr = async (imageBase64: string, fileName?: string, fromCamera: boolean = false) => {
    setIsOcrRunning(true);
    setOcrError(null);
    setOcrEngineNotice(null);
    setSaveError(null);

    try {
      const res = await fetch('/api/ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64, fileName }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setOcrError(
          data.error ||
            'AI-OCRの実行に失敗しました。PC上でOllama（gemma4:12b）が起動しているか確認してください。'
        );
        return;
      }

      const extractedText = String(data.rawText || '');
      const nextTitle =
        title.trim() && !title.startsWith('[カメラ撮影OCR]')
          ? title
          : fromCamera
          ? `[カメラ撮影OCR] ${data.suggestedTitle || '撮影書類'}`
          : data.suggestedTitle || title || '画像OCR読取書類';

      setTitle(nextTitle);
      setRawText(extractedText);
      setWasCameraCapture(fromCamera);
      setOcrEngineNotice(
        `${data.engine || 'Ollama Vision'} で文字認識完了（${data.inferenceTimeMs ?? 0}ms）`
      );
      await triggerAnalysis(nextTitle, extractedText, category, securityLevel, false);
    } catch (err: any) {
      setOcrError(
        `OCRサーバー通信エラー: ${err?.message || '校内Ollamaサーバーに接続できませんでした。'}`
      );
    } finally {
      setIsOcrRunning(false);
    }
  };

  const runPdfImport = async (file: File) => {
    setIsOcrRunning(true);
    setOcrError(null);
    setOcrEngineNotice(null);
    setSaveError(null);
    setDocumentFileType('pdf');

    try {
      const pdf = await pdfjsLib.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
      }).promise;

      if (pdf.numPages > 40) {
        throw new Error(`PDFが40ページを超えています。40ページ以内に分割してください。（${pdf.numPages}ページ）`);
      }

      const extractedPages: string[] = [];
      let ocrPageCount = 0;

      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
        const page = await pdf.getPage(pageNumber);
        const textContent = await page.getTextContent();
        const embeddedText = textContent.items
          .map((item: any) => String(item.str || (item.hasEOL ? '\n' : '')).trim())
          .filter(Boolean)
          .join(' ')
          .replace(/\s+\n/g, '\n')
          .trim();

        let pageText = embeddedText;
        if (embeddedText.length < 10) {
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          const context = canvas.getContext('2d');
          if (!context) {
            throw new Error(`${pageNumber}ページ目を描画できませんでした。`);
          }

          await page.render({ canvasContext: context, viewport, canvas } as any).promise;
          if (pageNumber === 1) {
            setOcrImagePreview(canvas.toDataURL('image/jpeg', 0.82));
          }

          const ocrRes = await fetch('/api/ocr', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              imageBase64: canvas.toDataURL('image/jpeg', 0.92),
              fileName: `${file.name}_page_${pageNumber}.jpg`,
            }),
          });
          const ocrData = await ocrRes.json();
          if (!ocrRes.ok || !ocrData.success) {
            throw new Error(
              ocrData.error || `${pageNumber}ページ目のPDF OCRに失敗しました。`
            );
          }
          pageText = String(ocrData.rawText || '').trim();
          ocrPageCount += 1;
        }

        extractedPages.push(`【${pageNumber}ページ目】\n${pageText || '（テキストを検出できませんでした）'}`);
      }

      const extractedText = extractedPages.join('\n\n');
      const nextTitle =
        file.name.replace(/\.pdf$/i, '').trim() || 'PDF取込書類';
      setTitle(nextTitle);
      setRawText(extractedText);
      setWasCameraCapture(false);
      setOcrEngineNotice(
        ocrPageCount > 0
          ? `PDF解析完了（埋め込みテキスト抽出＋${ocrPageCount}ページのOllama OCR）`
          : `PDF埋め込みテキストを抽出しました（${pdf.numPages}ページ）`
      );
      await triggerAnalysis(nextTitle, extractedText, category, securityLevel, false);
    } catch (err: any) {
      setOcrError(`PDF読取に失敗しました: ${err?.message || 'ファイル形式または内容を確認してください。'}`);
    } finally {
      setIsOcrRunning(false);
    }
  };

  const parseXml = (xml: string): XMLDocument => {
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    if (parsed.getElementsByTagName('parsererror').length > 0) {
      throw new Error('Office文書内のXMLを読み取れませんでした。');
    }
    return parsed;
  };

  const readOfficeXmlEntries = async (file: File): Promise<Map<string, string>> => {
    const buffer = await file.arrayBuffer();
    const view = new DataView(buffer);
    const minEndOffset = Math.max(0, view.byteLength - 22 - 0xffff);
    let endOffset = -1;

    for (let offset = view.byteLength - 22; offset >= minEndOffset; offset -= 1) {
      if (view.getUint32(offset, true) === 0x06054b50) {
        endOffset = offset;
        break;
      }
    }
    if (endOffset < 0) {
      throw new Error('Office文書のZIP構造を認識できませんでした。');
    }

    const commentLength = view.getUint16(endOffset + 20, true);
    if (endOffset + 22 + commentLength !== view.byteLength) {
      throw new Error('Office文書のZIP目録が不完全です。');
    }
    if (
      view.getUint16(endOffset + 4, true) !== 0 ||
      view.getUint16(endOffset + 6, true) !== 0 ||
      view.getUint16(endOffset + 8, true) !== view.getUint16(endOffset + 10, true)
    ) {
      throw new Error('複数ディスクに分割されたOffice文書には対応していません。');
    }

    const entryCount = view.getUint16(endOffset + 10, true);
    const centralDirectorySize = view.getUint32(endOffset + 12, true);
    const centralDirectoryOffset = view.getUint32(endOffset + 16, true);
    if (
      entryCount === 0xffff ||
      centralDirectoryOffset === 0xffffffff ||
      centralDirectorySize === 0xffffffff
    ) {
      throw new Error('ZIP64形式のOffice文書には対応していません。');
    }
    if (centralDirectoryOffset + centralDirectorySize > endOffset) {
      throw new Error('Office文書のZIP目録が破損しています。');
    }

    const xmlEntries = new Map<string, string>();
    let expandedXmlBytes = 0;
    let offset = centralDirectoryOffset;
    const decoder = new TextDecoder();

    for (let index = 0; index < entryCount; index += 1) {
      if (offset + 46 > view.byteLength || view.getUint32(offset, true) !== 0x02014b50) {
        throw new Error('Office文書のZIP目録が破損しています。');
      }

      const flags = view.getUint16(offset + 8, true);
      const compressionMethod = view.getUint16(offset + 10, true);
      const compressedSize = view.getUint32(offset + 20, true);
      const uncompressedSize = view.getUint32(offset + 24, true);
      const fileNameLength = view.getUint16(offset + 28, true);
      const extraLength = view.getUint16(offset + 30, true);
      const commentLength = view.getUint16(offset + 32, true);
      const localHeaderOffset = view.getUint32(offset + 42, true);
      const nameStart = offset + 46;
      const entryName = decoder.decode(new Uint8Array(buffer, nameStart, fileNameLength));
      offset = nameStart + fileNameLength + extraLength + commentLength;

      if (!entryName.endsWith('.xml') && !entryName.endsWith('.rels')) continue;
      if (flags & 1) {
        throw new Error('暗号化されたOffice文書には対応していません。');
      }
      if (uncompressedSize > 50 * 1024 * 1024 || expandedXmlBytes + uncompressedSize > 100 * 1024 * 1024) {
        throw new Error('Office文書内のXMLサイズが上限を超えています。');
      }
      if (localHeaderOffset + 30 > view.byteLength || view.getUint32(localHeaderOffset, true) !== 0x04034b50) {
        throw new Error('Office文書のデータ領域が破損しています。');
      }

      const localNameLength = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLength = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength;
      if (dataStart + compressedSize > view.byteLength) {
        throw new Error('Office文書のデータ領域が不完全です。');
      }

      let xmlBytes: Uint8Array;
      if (compressionMethod === 0) {
        xmlBytes = new Uint8Array(buffer, dataStart, compressedSize);
      } else if (compressionMethod === 8 && typeof DecompressionStream !== 'undefined') {
        const compressedBlob = new Blob([buffer.slice(dataStart, dataStart + compressedSize)]);
        const stream = compressedBlob.stream().pipeThrough(new DecompressionStream('deflate-raw'));
        const reader = stream.getReader();
        const chunks: Uint8Array[] = [];
        let decompressedSize = 0;
        const maxEntrySize = Math.min(50 * 1024 * 1024, 100 * 1024 * 1024 - expandedXmlBytes);
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          decompressedSize += value.byteLength;
          if (decompressedSize > maxEntrySize) {
            await reader.cancel();
            throw new Error('Office文書内のXMLサイズが上限を超えています。');
          }
          chunks.push(value);
        }
        xmlBytes = new Uint8Array(decompressedSize);
        let chunkOffset = 0;
        for (const chunk of chunks) {
          xmlBytes.set(chunk, chunkOffset);
          chunkOffset += chunk.byteLength;
        }
      } else {
        throw new Error('このOffice文書の圧縮形式には対応していません。');
      }

      if (xmlBytes.byteLength !== uncompressedSize) {
        throw new Error('Office文書内のXMLを正しく展開できませんでした。');
      }
      expandedXmlBytes += xmlBytes.byteLength;
      xmlEntries.set(entryName, decoder.decode(xmlBytes));
    }

    return xmlEntries;
  };

  const resolveOfficePath = (basePath: string, target: string): string => {
    const parts = (target.startsWith('/') ? target.slice(1) : `${basePath}/${target}`).split('/');
    const normalized: string[] = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') normalized.pop();
      else normalized.push(part);
    }
    return normalized.join('/');
  };

  const extractDocxText = (entries: Map<string, string>): string => {
    const documentXml = entries.get('word/document.xml');
    if (!documentXml) throw new Error('Word本文が見つかりません。');
    const document = parseXml(documentXml);
    const paragraphs = Array.from(document.getElementsByTagNameNS('*', 'p'))
      .map((paragraph) => Array.from(paragraph.getElementsByTagNameNS('*', 't'))
        .map((textNode) => textNode.textContent || '')
        .join('')
        .trim())
      .filter(Boolean);
    return paragraphs.join('\n');
  };

  const extractXlsxText = (entries: Map<string, string>): string => {
    const workbookXml = entries.get('xl/workbook.xml');
    const relationshipsXml = entries.get('xl/_rels/workbook.xml.rels');
    if (!workbookXml || !relationshipsXml) throw new Error('Excelのブック情報が見つかりません。');

    const workbook = parseXml(workbookXml);
    const relationships = parseXml(relationshipsXml);
    const relationshipMap = new Map<string, string>();
    Array.from(relationships.getElementsByTagNameNS('*', 'Relationship')).forEach((relationship) => {
      relationshipMap.set(
        relationship.getAttribute('Id') || '',
        resolveOfficePath('xl', relationship.getAttribute('Target') || '')
      );
    });
    const sharedStringsXml = entries.get('xl/sharedStrings.xml');
    const sharedStrings = sharedStringsXml
      ? Array.from(parseXml(sharedStringsXml).getElementsByTagNameNS('*', 'si'))
        .map((item) => Array.from(item.getElementsByTagNameNS('*', 't'))
          .map((textNode) => textNode.textContent || '')
          .join(''))
      : [];

    return Array.from(workbook.getElementsByTagNameNS('*', 'sheet')).map((sheet) => {
      const sheetName = sheet.getAttribute('name') || 'シート';
      const relationshipId = sheet.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'id'
      );
      const sheetPath = relationshipMap.get(relationshipId || '');
      const sheetXml = sheetPath ? entries.get(sheetPath) : undefined;
      if (!sheetXml) return `【${sheetName}】\n（データを読み取れませんでした）`;

      const rows = Array.from(parseXml(sheetXml).getElementsByTagNameNS('*', 'row')).map((row) => {
        const cells: string[] = [];
        Array.from(row.getElementsByTagNameNS('*', 'c')).forEach((cell) => {
          const reference = cell.getAttribute('r') || '';
          const columnName = reference.match(/^[A-Z]+/i)?.[0] || '';
          let columnIndex = 0;
          for (const letter of columnName.toUpperCase()) {
            columnIndex = columnIndex * 26 + letter.charCodeAt(0) - 64;
          }
          columnIndex = Math.max(0, columnIndex - 1);
          if (columnIndex > 2000) return;

          const cellType = cell.getAttribute('t');
          const valueNode = cell.getElementsByTagNameNS('*', 'v')[0];
          const value = valueNode?.textContent || '';
          const text = cellType === 's'
            ? sharedStrings[Number(value)] || ''
            : cellType === 'inlineStr'
            ? Array.from(cell.getElementsByTagNameNS('*', 't'))
              .map((textNode) => textNode.textContent || '')
              .join('')
            : value;
          cells[columnIndex] = text;
        });
        return cells.join('\t').trimEnd();
      }).filter(Boolean);
      return `【${sheetName}】\n${rows.join('\n')}`;
    }).filter(Boolean).join('\n\n');
  };

  const extractPptxText = (entries: Map<string, string>): string => {
    const presentationXml = entries.get('ppt/presentation.xml');
    const relationshipsXml = entries.get('ppt/_rels/presentation.xml.rels');
    if (!presentationXml || !relationshipsXml) throw new Error('PowerPointのスライド情報が見つかりません。');
    const relationships = parseXml(relationshipsXml);
    const relationshipMap = new Map<string, string>();
    Array.from(relationships.getElementsByTagNameNS('*', 'Relationship')).forEach((relationship) => {
      relationshipMap.set(
        relationship.getAttribute('Id') || '',
        resolveOfficePath('ppt', relationship.getAttribute('Target') || '')
      );
    });
    const presentation = parseXml(presentationXml);

    return Array.from(presentation.getElementsByTagNameNS('*', 'sldId')).map((slideId, index) => {
      const relationshipId = slideId.getAttributeNS(
        'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
        'id'
      );
      const slidePath = relationshipMap.get(relationshipId || '');
      const slideXml = slidePath ? entries.get(slidePath) : undefined;
      if (!slideXml) return `【${index + 1}枚目】\n（テキストを読み取れませんでした）`;
      const slide = parseXml(slideXml);
      const paragraphs = Array.from(slide.getElementsByTagNameNS('*', 'p'))
        .map((paragraph) => Array.from(paragraph.getElementsByTagNameNS('*', 't'))
          .map((textNode) => textNode.textContent || '')
          .join('')
          .trim())
        .filter(Boolean);
      return `【${index + 1}枚目】\n${paragraphs.join('\n')}`;
    }).join('\n\n');
  };

  const extractOfficeText = async (file: File, fileType: 'docx' | 'xlsx' | 'pptx'): Promise<string> => {
    const entries = await readOfficeXmlEntries(file);
    if (fileType === 'docx') return extractDocxText(entries);
    if (fileType === 'xlsx') return extractXlsxText(entries);
    return extractPptxText(entries);
  };

  const runTextFileImport = async (file: File, fileType: SchoolDoc['fileType']) => {
    setIsOcrRunning(true);
    setOcrError(null);
    setOcrEngineNotice(null);
    setSaveError(null);
    setDocumentFileType(fileType);
    try {
      let extractedText: string;
      if (fileType === 'docx' || fileType === 'xlsx' || fileType === 'pptx') {
        extractedText = await extractOfficeText(file, fileType);
      } else {
        extractedText = await file.text();
        if (fileType === 'html') {
          const html = new DOMParser().parseFromString(extractedText, 'text/html');
          html.querySelectorAll('script, style, noscript').forEach((element) => element.remove());
          extractedText = html.body.textContent || '';
        }
      }
      if (!extractedText.trim()) {
        throw new Error('ファイルから読み取れる本文がありません。');
      }

      const nextTitle = file.name.replace(/\.[^.]+$/, '').trim() || 'ファイル取込書類';
      setTitle(nextTitle);
      setRawText(extractedText);
      setWasCameraCapture(false);
      setOcrEngineNotice(`${fileType.toUpperCase()}からテキストを抽出しました`);
      await triggerAnalysis(nextTitle, extractedText, category, securityLevel, false);
    } catch (err: any) {
      setOcrError(`ファイル読取に失敗しました: ${err?.message || 'ファイル形式または内容を確認してください。'}`);
    } finally {
      setIsOcrRunning(false);
    }
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      setCameraError(
        'カメラ映像フレームを取得できませんでした。権限を確認するか、画像ファイルアップロード・テキスト入力をご利用ください。'
      );
      return;
    }

    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCameraError('カメラ画像のキャプチャ処理に失敗しました。');
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!blob) {
      setCameraError('撮影画像を保存用データに変換できませんでした。');
      return;
    }
    setSourceFile(new File([blob], 'camera_capture.jpg', { type: 'image/jpeg' }));
    setDocumentFileType('handwriting');
    setOcrImagePreview(dataUrl);
    stopCamera();
    setSourceMode('upload');
    await runImageOcr(dataUrl, 'camera_capture.jpg', true);
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const extension = file.name.split('.').pop()?.toLowerCase() || '';
    const supportedFileTypes: Record<string, SchoolDoc['fileType']> = {
      pdf: 'pdf',
      docx: 'docx',
      xlsx: 'xlsx',
      pptx: 'pptx',
      jpg: 'jpg',
      jpeg: 'jpg',
      png: 'png',
      webp: 'webp',
      txt: 'txt',
      csv: 'csv',
      md: 'md',
      html: 'html',
      htm: 'html',
      json: 'json',
      xml: 'xml',
    };
    const fileType = supportedFileTypes[extension];
    if (!fileType) {
      setOcrError('対応形式は PDF / Word / Excel / PowerPoint / TXT / CSV / Markdown / HTML / JSON / XML / PNG / JPEG / WebP です。');
      return;
    }

    if (fileType === 'pdf') {
      if (file.size > 50 * 1024 * 1024) {
        setOcrError('PDFサイズは 50MB 以下にしてください。');
        return;
      }
      setSourceMode('upload');
      setSourceFile(file);
      void runPdfImport(file);
      return;
    }

    const isImage = fileType === 'jpg' || fileType === 'png' || fileType === 'webp';
    const maxSize = isImage ? 20 * 1024 * 1024 : 50 * 1024 * 1024;
    if (file.size > maxSize) {
      setOcrError(`${isImage ? '画像' : 'ファイル'}サイズは ${isImage ? '20' : '50'}MB 以下にしてください。`);
      return;
    }
    setSourceMode('upload');
    setDocumentFileType(fileType);
    setSourceFile(file);

    if (!isImage) {
      void runTextFileImport(file, fileType);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const readDataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = readDataUrl.split(',')[1];
      if (!base64) {
        setOcrError('画像ファイルの読み込みに失敗しました。');
        return;
      }
      const mimeType = fileType === 'jpg' ? 'image/jpeg' : `image/${fileType}`;
      const dataUrl = `data:${mimeType};base64,${base64}`;
      setOcrImagePreview(dataUrl);
      void runImageOcr(dataUrl, file.name, false);
    };
    reader.onerror = () => {
      setOcrError('画像ファイルの読み込み中にエラーが発生しました。');
    };
    reader.readAsDataURL(file);
  };

  const triggerAnalysis = async (
    t: string = title,
    textToAnalyze: string = rawText,
    cat: CategoryType = category,
    sec: SecurityLevel = securityLevel,
    preserveUserEdits: boolean = true
  ) => {
    if (!textToAnalyze.trim() && !t.trim()) return;
    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: t,
          rawText: textToAnalyze,
          category: cat,
          securityLevel: sec,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAnalysisResult(data);
        if (!preserveUserEdits || tags.length === 0) {
          setTags(data.autoTags || []);
        }
        if (!preserveUserEdits || customDeadlines.length === 0) {
          setCustomDeadlines(data.deadlines || []);
        }
        setDuplicateAlert(data.duplicates && data.duplicates.length > 0 ? data.duplicates : null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim().replace(/^#/, '');
    if (clean && !tags.includes(clean)) {
      setTags([...tags, clean]);
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleAddDeadline = () => {
    if (!newDeadlineDate.trim()) return;
    const item: DeadlineItem = {
      label: newDeadlineLabel.trim() || '期限',
      dateText: newDeadlineDate.trim(),
      type: newDeadlineType,
      urgency: newDeadlineUrgency,
    };
    setCustomDeadlines((prev) => [...prev, item]);
    setNewDeadlineDate('');
  };

  const handleRemoveDeadline = (index: number) => {
    setCustomDeadlines((prev) => prev.filter((_, idx) => idx !== index));
  };

  const uploadSourceFile = async (documentId: string, file: File): Promise<SchoolDoc> => {
    const res = await fetch(
      `/api/documents/${documentId}/source?fileName=${encodeURIComponent(file.name)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file,
      }
    );
    const data = await res.json();
    if (!res.ok || !data.document) {
      throw new Error(data.error || '元ファイルの保存に失敗しました。');
    }
    return data.document;
  };

  const clearFormAfterSave = () => {
    setTitle('');
    setRawText('');
    setReceivedFrom('');
    setCustomDeadlines([]);
    setTags([]);
    setAnalysisResult(null);
    setDuplicateAlert(null);
    setWasCameraCapture(false);
    setOcrImagePreview(null);
    setOcrError(null);
    setOcrEngineNotice(null);
    setSourceFile(null);
    setPendingSourceUpload(null);
  };

  const handleSaveToChroma = async (options?: { forceSave?: boolean; updateDocId?: string }) => {
    if (!title || !rawText) return;
    setIsAnalyzing(true);
    setSaveError(null);

    try {
      if (pendingSourceUpload && sourceFile) {
        const document = await uploadSourceFile(pendingSourceUpload.document.id, sourceFile);
        onDocumentAdded(
          document,
          pendingSourceUpload.isUpdate,
          pendingSourceUpload.backupStatus
        );
        clearFormAfterSave();
        onClose();
        return;
      }

      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          category,
          securityLevel,
          importance,
          department,
          receivedFrom,
          author,
          rawText,
          fileType: wasCameraCapture ? 'handwriting' : documentFileType,
          customTags: tags,
          customDeadlines,
          forceSave: options?.forceSave,
          updateDocId: options?.updateDocId,
        }),
      });

      const data = await res.json();
      if (res.status === 409 && data.duplicates) {
        setDuplicateAlert(data.duplicates);
        bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (!res.ok) throw new Error(data.error || '保存エラー');
      let savedDocument: SchoolDoc = data.document;
      const isUpdate = Boolean(data.updated);

      if (sourceFile) {
        try {
          savedDocument = await uploadSourceFile(savedDocument.id, sourceFile);
        } catch (error: any) {
          setPendingSourceUpload({
            document: savedDocument,
            isUpdate,
            backupStatus: data.backupStatus,
          });
          onDocumentAdded(savedDocument, isUpdate, data.backupStatus);
          setSaveError(
            `書類本文は保存済みですが、元ファイルの保存に失敗しました: ${error?.message || '通信エラー'}。下のボタンから再試行してください。`
          );
          bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }

      onDocumentAdded(savedDocument, isUpdate, data.backupStatus);
      clearFormAfterSave();
      onClose();
    } catch (err: any) {
      setSaveError(
        pendingSourceUpload
          ? `元ファイルの保存に失敗しました: ${err.message}`
          : `書類の保存に失敗しました: ${err.message}`
      );
      bodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/40 backdrop-blur-[2px]">
      <div className="bg-white rounded-xl shadow-xl max-w-5xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[94vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <ScanLine className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 tracking-tight truncate">
                書類取り込み・ローカルAI解析
              </h3>
              <p className="text-xs text-slate-500 truncate">
                OCR読取、期限検出、重複チェックを実行して保存します
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Source Mode Tabs */}
        <div className="px-6 py-3 bg-slate-50/70 border-b border-slate-200 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`h-8 px-3 rounded-md text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap truncate ${
                sourceMode === 'upload'
                  ? 'bg-white text-indigo-700 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5 shrink-0" />
              <span>ファイル取り込み・手動入力</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('camera')}
              className={`h-8 px-3 rounded-md text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap truncate ${
                sourceMode === 'camera'
                  ? 'bg-white text-indigo-700 font-semibold shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>カメラ撮影</span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div ref={bodyScrollRef} className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm">
          {saveError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-lg p-3 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          {/* Image OCR Upload Box (shown in upload tab) */}
          {sourceMode === 'upload' && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>PDF・Office文書・テキスト・画像から内容を取り込み</span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    PDF / Word / Excel / PowerPoint / TXT / CSV / Markdown / HTML / JSON / XML / PNG / JPEG / WebPに対応。スキャンPDFや画像はOllama VisionでOCRします。
                  </p>
                </div>

                <div className="shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.xlsx,.pptx,.txt,.csv,.md,.html,.htm,.json,.xml,.png,.jpg,.jpeg,.webp"
                    onChange={handleImageFileChange}
                    disabled={pendingSourceUpload !== null}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isOcrRunning}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold rounded-lg text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {isOcrRunning ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>OCR認識中...</span>
                      </>
                    ) : (
                      <>
                        <FileUp className="w-3.5 h-3.5" />
                        <span>ファイルを選択</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isOcrRunning && (
                <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 rounded-lg p-3 text-xs flex items-center gap-2">
                  <Loader2 className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
                  <span>ファイルのテキスト抽出または校内 Ollama OCRを実行中です...</span>
                </div>
              )}

              {ocrEngineNotice && !isOcrRunning && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg p-3 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{ocrEngineNotice}</span>
                </div>
              )}

              {ocrError && !isOcrRunning && (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-3 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{ocrError}</span>
                </div>
              )}

              {ocrImagePreview && (
                <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-lg p-2.5">
                  <img
                    src={ocrImagePreview}
                    alt="OCR読取対象プレビュー"
                    className="w-16 h-16 object-cover rounded border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0 flex-1 text-[11px] text-slate-600">
                    <div className="font-semibold text-slate-800">取り込み画像プレビュー</div>
                    <div className="truncate">
                      抽出されたテキストは下の本文欄で編集・確認してから保存できます。
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOcrImagePreview(null)}
                    className="text-[11px] text-slate-400 hover:text-slate-700 px-2 py-1"
                  >
                    閉じる
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Camera Viewport */}
          {sourceMode === 'camera' && (
            <div className="space-y-3">
              <div className="relative rounded-lg overflow-hidden bg-slate-900 aspect-video flex items-center justify-center border border-slate-200">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                <div className="absolute inset-6 border border-dashed border-emerald-400/80 rounded-lg pointer-events-none flex flex-col justify-between p-3">
                  <div className="text-[11px] text-emerald-300 font-mono bg-slate-900/70 px-2 py-0.5 rounded w-fit">
                    AI-OCR 撮影枠
                  </div>
                  <div className="text-[11px] text-emerald-300 font-mono text-center">
                    書類全体を枠内に収めて撮影してください
                  </div>
                </div>

                {cameraError && (
                  <div className="absolute inset-0 bg-slate-900/90 p-4 flex flex-col items-center justify-center text-center text-white">
                    <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
                    <p className="text-xs max-w-md">{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => setSourceMode('upload')}
                      className="mt-3 h-8 px-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
                    >
                      画像ファイル・手動入力へ切り替え
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={capturePhoto}
                  disabled={isOcrRunning}
                  className="h-9 inline-flex items-center gap-2 px-5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold rounded-lg transition-colors text-xs sm:text-sm"
                >
                  <Camera className="w-4 h-4" />
                  <span>{isOcrRunning ? 'OCR認識中...' : '撮影してOllama AI-OCRを実行'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Duplicate Detection Alert Banner */}
          {duplicateAlert && duplicateAlert.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold text-amber-900">
                    重複検知：類似・同一の書類が既に登録されています
                  </h4>
                  <p className="text-xs text-amber-800">
                    二重保存を防ぐため、既存書類の新しい版として改訂更新するか選択してください。
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {duplicateAlert.map((dup) => (
                  <div
                    key={dup.id}
                    className="bg-white border border-amber-200 rounded-lg p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-amber-800">
                        <span className="font-semibold">{dup.matchType}</span>
                        <span>·</span>
                        <span>一致度 {(dup.similarityScore * 100).toFixed(0)}%</span>
                        <span>·</span>
                        <span>
                          現行 v{dup.version} ({dup.date})
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900 truncate mt-0.5">
                        {dup.title}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSaveToChroma({ updateDocId: dup.id })}
                      disabled={isAnalyzing}
                      className="h-8 px-3 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-xs inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                    >
                      <GitMerge className="w-3.5 h-3.5" />
                      <span>v{dup.version + 1} として改訂保存</span>
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveToChroma({ forceSave: true })}
                  disabled={isAnalyzing}
                  className="h-8 px-3 text-xs font-medium text-amber-900 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors"
                >
                  別書類として新規保存する
                </button>
              </div>
            </div>
          )}

          {/* Metadata & Document Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                書類名・件名
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDuplicateAlert(null);
                }}
                onBlur={() => triggerAnalysis(title, rawText, category, securityLevel)}
                placeholder="例: 令和7年度 体育祭実施要項"
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15 font-medium"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                担当部署 / 委員会
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="例: 生徒指導部 / 教務部"
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                受領元・配布元（誰からもらった資料か）
              </label>
              <input
                type="text"
                value={receivedFrom}
                onChange={(e) => setReceivedFrom(e.target.value)}
                placeholder="例: 教頭先生 / 教育委員会 / PTA本部 / 保護者〇〇様"
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                書類区分（カテゴリ）
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as CategoryType;
                  setCategory(nextCat);
                  triggerAnalysis(title, rawText, nextCat, securityLevel);
                }}
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15"
              >
                <option value="学年経営">学年経営</option>
                <option value="行事マニュアル">行事マニュアル</option>
                <option value="PTA資料">PTA資料</option>
                <option value="生徒指導">生徒指導</option>
                <option value="事務・予算">事務・予算</option>
                <option value="保健・安全">保健・安全</option>
                <option value="定期考査・成績">定期考査・成績</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                分類・秘匿度タグ
              </label>
              <select
                value={securityLevel}
                onChange={(e) => {
                  const nextSec = e.target.value as SecurityLevel;
                  setSecurityLevel(nextSec);
                  triggerAnalysis(title, rawText, category, nextSec);
                }}
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15 font-medium"
              >
                <option value="全校共有">全校共有（一般的な共有資料）</option>
                <option value="学年・部局限定">学年・部局限定（特定学年・部局向け）</option>
                <option value="機密">機密（要配慮・取り扱い注意）</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 mb-1.5 block">
                重要度（記入者選択）
              </label>
              <select
                value={importance}
                onChange={(e) => setImportance(e.target.value as ImportanceLevel)}
                className="w-full h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15 font-medium"
              >
                <option value="緊急・重要">緊急・重要</option>
                <option value="重要">重要</option>
                <option value="通常">通常</option>
              </select>
            </div>
          </div>

          {/* Deadline Configuration Section */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-indigo-600" />
                <span>期限の設定（提出期限・開催日など）</span>
              </span>
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                設定済: {customDeadlines.length}件
              </span>
            </div>

            {customDeadlines.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {customDeadlines.map((dl, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-2 bg-white border border-slate-200 px-2.5 py-1 rounded-lg text-xs"
                  >
                    <span className="text-slate-500">{dl.label}:</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        dl.urgency === '緊急' ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {dl.dateText}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDeadline(idx)}
                      className="text-slate-400 hover:text-rose-600 font-bold"
                      aria-label={`${dl.label}を削除`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newDeadlineLabel}
                onChange={(e) => setNewDeadlineLabel(e.target.value)}
                placeholder="期限名（例: 提出期限）"
                className="flex-1 min-w-[140px] h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
              />
              <input
                type="date"
                value={newDeadlineDate}
                onChange={(e) => setNewDeadlineDate(e.target.value)}
                className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-indigo-600"
              />
              <select
                value={newDeadlineType}
                onChange={(e) => setNewDeadlineType(e.target.value as DeadlineItem['type'])}
                className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
              >
                <option value="提出期限">提出期限</option>
                <option value="開催日">開催日</option>
                <option value="定期期日">定期期日</option>
              </select>
              <select
                value={newDeadlineUrgency}
                onChange={(e) => setNewDeadlineUrgency(e.target.value as DeadlineItem['urgency'])}
                className="h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
              >
                <option value="緊急">緊急</option>
                <option value="近日">近日</option>
                <option value="通常">通常</option>
              </select>
              <button
                type="button"
                onClick={handleAddDeadline}
                disabled={!newDeadlineDate.trim()}
                className="h-8 px-3.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                追加
              </button>
            </div>
          </div>

          {/* Raw Text Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700">
                書類本文（VLM-OCR読み取り結果 / テキスト内容）
              </label>
              <button
                type="button"
                onClick={() => triggerAnalysis(title, rawText, category, securityLevel)}
                className="text-xs text-indigo-700 hover:text-indigo-800 font-semibold inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                <span>AI自動解析を実行</span>
              </button>
            </div>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setDuplicateAlert(null);
              }}
              onBlur={() => triggerAnalysis(title, rawText, category, securityLevel)}
              placeholder="書類のテキスト内容を入力または貼り付けてください..."
              className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/15 leading-relaxed"
            />
          </div>

          {/* AI Analysis Preview Cards */}
          {analysisResult && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">
                    重要度（記入者選択）
                  </div>
                  <select
                    value={importance}
                    onChange={(e) => setImportance(e.target.value as ImportanceLevel)}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-600"
                  >
                    <option value="緊急・重要">緊急・重要</option>
                    <option value="重要">重要</option>
                    <option value="通常">通常</option>
                  </select>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-indigo-600" />
                    <span>期限・開催日自動検出</span>
                  </div>
                  {analysisResult.deadlines.length > 0 ? (
                    <div className="space-y-1 font-mono tabular-nums text-[11px]">
                      {analysisResult.deadlines.map((dl, idx) => (
                        <div key={idx} className="flex items-center justify-between gap-2">
                          <span className="font-sans text-slate-600 truncate">{dl.label}</span>
                          <span
                            className={
                              dl.urgency === '緊急'
                                ? 'text-rose-700 font-bold shrink-0'
                                : 'text-slate-900 font-semibold shrink-0'
                            }
                          >
                            {dl.dateText}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-slate-400 text-[11px]">期限記載は検出されませんでした</div>
                  )}
                </div>
              </div>

              {/* Auto-Tags Editor */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
                <div className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-indigo-600" />
                  <span>自動生成タグ（編集可）</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 bg-white border border-slate-200 px-2.5 py-1 rounded-md text-[11px] font-medium text-indigo-700"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="text-slate-400 hover:text-rose-600 font-bold"
                        aria-label={`${tag}を削除`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag();
                        }
                      }}
                      placeholder="タグ追加..."
                      className="h-7 px-2 text-[11px] bg-white border border-slate-200 rounded-md w-28 focus:outline-none focus:border-indigo-600"
                    />
                    <button
                      type="button"
                      onClick={handleAddTag}
                      className="h-7 w-7 inline-flex items-center justify-center text-indigo-600 hover:bg-indigo-50 rounded-md"
                      title="タグを追加"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* AI Summary Preview */}
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1">
                <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>AI要約プレビュー</span>
                </div>
                <p className="text-slate-700 leading-relaxed">{analysisResult.summary}</p>
              </div>

            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs text-slate-500 truncate">
            重複検知・自動タグ付け後に校内保存されます
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={() => handleSaveToChroma()}
              disabled={!title.trim() || !rawText.trim() || isAnalyzing}
              className="h-9 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="w-4 h-4" />
            <span>{pendingSourceUpload ? '原本保存を再試行' : '校内書庫へ保存'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
