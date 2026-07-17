/**
 * Google Workspace REST API Helpers
 */
import { jsPDF } from 'jspdf';

// Helper to handle fetch errors
async function handleResponse(res: Response) {
  if (!res.ok) {
    const errorText = await res.text();
    let parsedError;
    try {
      parsedError = JSON.parse(errorText);
    } catch {
      parsedError = errorText;
    }
    throw new Error(
      parsedError?.error?.message || `Request failed with status ${res.status}`
    );
  }
  return res.json();
}

/**
 * 1. GOOGLE DOCS (via Drive auto-conversion for rich HTML)
 */
export async function createGoogleDoc(title: string, htmlContent: string, token: string) {
  const boundary = 'foo_bar_baz';
  
  const metadata = {
    name: title,
    mimeType: 'application/vnd.google-apps.document',
  };

  const multipartBody = 
    `\r\n--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/html; charset=UTF-8\r\n\r\n` +
    `<html><head><meta charset="utf-8"></head><body>${htmlContent}</body></html>\r\n` +
    `--${boundary}--`;

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  return handleResponse(res);
}

/**
 * 2. GOOGLE TASKS
 */
export async function getOrCreateTaskList(token: string): Promise<string> {
  // 1. Check if "Kumparan Editor" list exists
  const listRes = await fetch('https://www.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const listsData = await handleResponse(listRes);
  const existingList = listsData.items?.find((list: any) => list.title === 'Kumparan Editor');
  
  if (existingList) {
    return existingList.id;
  }

  // 2. Create it if not exists
  const createRes = await fetch('https://www.googleapis.com/tasks/v1/users/@me/lists', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: 'Kumparan Editor' }),
  });
  const newList = await handleResponse(createRes);
  return newList.id;
}

export async function addGoogleTask(taskListId: string, title: string, notes: string, token: string) {
  const res = await fetch(`https://www.googleapis.com/tasks/v1/lists/${taskListId}/tasks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      notes,
    }),
  });
  return handleResponse(res);
}

export async function listGoogleTasks(taskListId: string, token: string) {
  const res = await fetch(`https://www.googleapis.com/tasks/v1/lists/${taskListId}/tasks`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return handleResponse(res);
}

export async function deleteGoogleTask(taskListId: string, taskId: string, token: string) {
  const res = await fetch(`https://www.googleapis.com/tasks/v1/lists/${taskListId}/tasks/${taskId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to delete task: ${res.statusText}`);
  }
  return true;
}

/**
 * 3. GOOGLE FORMS (Create question forms based on AI inquiries)
 */
export async function createGoogleForm(title: string, questions: string[], token: string) {
  // 1. Create a blank form
  const createRes = await fetch('https://forms.googleapis.com/v1/forms', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      info: {
        title: title,
        documentTitle: title,
      },
    }),
  });
  const form = await handleResponse(createRes);
  const formId = form.formId;

  // 2. Add questions using batchUpdate
  if (questions.length > 0) {
    const requests = questions.map((q, idx) => ({
      createItem: {
        item: {
          title: q,
          questionItem: {
            question: {
              required: true,
              textQuestion: {
                paragraph: true,
              },
            },
          },
        },
        location: {
          index: idx,
        },
      },
    }));

    const updateRes = await fetch(`https://forms.googleapis.com/v1/forms/${formId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ requests }),
    });
    await handleResponse(updateRes);
  }

  return form;
}

/**
 * 4. GOOGLE KEEP SIMULATOR (using a JSON store in Google Drive appData/root)
 * Since Keep API scopes are restricted for standard developer accounts,
 * we store keep-style notes in a specific folder or file 'kumparan_keep_notes.json'
 * in Google Drive. This offers 100% reliable cloud-saved Keep notes.
 */
export interface KeepNote {
  id: string;
  title: string;
  content: string;
  color: string; // Tailwind bg color class
  updatedAt: string;
}

const NOTES_FILE_NAME = 'kumparan_keep_notes.json';

async function findNotesFile(token: string): Promise<string | null> {
  const query = encodeURIComponent(`name = '${NOTES_FILE_NAME}' and trashed = false`);
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await handleResponse(res);
  return data.files?.[0]?.id || null;
}

export async function fetchKeepNotes(token: string): Promise<KeepNote[]> {
  try {
    const fileId = await findNotesFile(token);
    if (!fileId) {
      return [];
    }
    const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error('Error fetching keep notes:', err);
    return [];
  }
}

export async function fetchRealKeepNotes(token: string): Promise<any[]> {
  const res = await fetch('https://keep.googleapis.com/v1/notes', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Google Keep API error: ${res.status} ${res.statusText}`);
  }
  const data = await res.json();
  return data.notes || [];
}

export async function createRealKeepNote(title: string, content: string, token: string) {
  const res = await fetch('https://keep.googleapis.com/v1/notes', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      body: {
        text: {
          text: content,
        },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Failed to create Google Keep note: ${res.statusText}`);
  }
  return handleResponse(res);
}

export async function saveKeepNotes(notes: KeepNote[], token: string): Promise<void> {
  const fileId = await findNotesFile(token);
  const boundary = 'keep_boundary';
  const metadata = {
    name: NOTES_FILE_NAME,
    mimeType: 'application/json',
  };

  const multipartBody = 
    `\r\n--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(notes)}\r\n` +
    `--${boundary}--`;

  if (fileId) {
    // Update existing file
    await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });
  } else {
    // Create new file
    await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    });
  }
}

/**
 * Generates a formatted PDF blob from article content and uploads it to Google Drive
 */
export async function exportArticleAsPdf(
  title: string,
  topic: string,
  format: string,
  tone: string,
  articleContent: string,
  token: string
) {
  const doc = new jsPDF({
    orientation: 'p',
    unit: 'mm',
    format: 'a4'
  });

  const marginX = 20;
  const maxLineWidth = 170; // 210 - 20 - 20
  let y = 15;
  const pageHeight = 297;

  // Helper function to handle word wrapping and page breaks
  function checkPageBreak(neededHeight: number) {
    if (y + neededHeight > pageHeight - 20) {
      doc.addPage();
      y = 20; // reset y to top margin of the new page
      // Draw a mini running header on new pages
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text('Kumparan AI Assistant - Draf Laporan Jurnalistik', marginX, 10);
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.2);
      doc.line(marginX, 12, 190, 12);
    }
  }

  function cleanMarkdownText(text: string): string {
    return text
      .replace(/\*\*(.*?)\*\*/g, '$1') // remove **
      .replace(/\*(.*?)\*/g, '$1')     // remove *
      .replace(/__(.*?)__/g, '$1')     // remove __
      .replace(/_(.*?)_/g, '$1')       // remove _
      .replace(/`([^`]+)`/g, '$1')     // remove backticks
      .trim();
  }

  // Draw Header Banner
  doc.setFillColor(37, 99, 235); // Kumparan Blue
  doc.rect(marginX, y, maxLineWidth, 3, 'F');
  y += 8;

  // Logo Text
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(37, 99, 235);
  doc.text('KUMPARAN AI ASSISTANT', marginX, y);
  
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139); // slate-400
  doc.text('CMS & INVESTIGATIVE SUITE • STANDARD SOP JURNALISTIK', 112, y);
  y += 4;

  // Divider Line
  doc.setDrawColor(226, 232, 240); // slate-200
  doc.setLineWidth(0.3);
  doc.line(marginX, y, 190, y);
  y += 6;

  // Metadata Card
  doc.setFillColor(248, 250, 252); // slate-50
  doc.rect(marginX, y, maxLineWidth, 24, 'F');
  doc.setDrawColor(241, 245, 249);
  doc.rect(marginX, y, maxLineWidth, 24, 'D');

  const dateStr = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105); // slate-600
  doc.text('TOPIK / BRIEF:', marginX + 4, y + 5);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42); // slate-900
  const topicWrapped = doc.splitTextToSize(topic, 120);
  doc.text(topicWrapped.slice(0, 2), marginX + 28, y + 5); // limit to 2 lines

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('FORMAT:', marginX + 4, y + 14);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(format, marginX + 28, y + 14);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('TONE:', marginX + 80, y + 14);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(tone, marginX + 92, y + 14);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('TANGGAL:', marginX + 4, y + 20);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(dateStr, marginX + 28, y + 20);

  y += 32;

  // Render Article Body
  const lines = articleContent.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    if (line === '') {
      y += 4; // Paragraph gap
      continue;
    }

    // Heading 1
    if (line.startsWith('# ')) {
      const text = cleanMarkdownText(line.substring(2));
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42); // slate-900
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 7 + 4;
      checkPageBreak(neededHeight);
      
      doc.text(wrappedText, marginX, y + 5);
      y += neededHeight;
    }
    // Heading 2
    else if (line.startsWith('## ')) {
      const text = cleanMarkdownText(line.substring(3));
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 6 + 3;
      checkPageBreak(neededHeight);
      
      doc.text(wrappedText, marginX, y + 4);
      y += neededHeight;
    }
    // Heading 3
    else if (line.startsWith('### ')) {
      const text = cleanMarkdownText(line.substring(4));
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85); // slate-700
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 5 + 3;
      checkPageBreak(neededHeight);
      
      doc.text(wrappedText, marginX, y + 4);
      y += neededHeight;
    }
    // Bullet List Items
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      const text = cleanMarkdownText(line.substring(2));
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85); // slate-700
      const indentX = 5;
      const bullet = '• ';
      const wrappedText = doc.splitTextToSize(text, maxLineWidth - indentX);
      const neededHeight = wrappedText.length * 4.5 + 2;
      checkPageBreak(neededHeight);
      
      doc.text(bullet, marginX, y + 3);
      doc.text(wrappedText, marginX + indentX, y + 3);
      y += neededHeight;
    }
    // Numbered List Items
    else if (/^\d+[\.\)]\s+/.test(line)) {
      const match = line.match(/^(\d+[\.\)]\s+)(.*)/);
      const prefix = match ? match[1] : '';
      const text = cleanMarkdownText(match ? match[2] : line);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      
      const indentX = 7;
      const wrappedText = doc.splitTextToSize(text, maxLineWidth - indentX);
      const neededHeight = wrappedText.length * 4.5 + 2;
      checkPageBreak(neededHeight);
      
      doc.text(prefix, marginX, y + 3);
      doc.text(wrappedText, marginX + indentX, y + 3);
      y += neededHeight;
    }
    // Quote block or standard markdown quote
    else if (line.startsWith('> ')) {
      const text = cleanMarkdownText(line.substring(2));
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139); // slate-500
      
      const indentX = 5;
      const wrappedText = doc.splitTextToSize(text, maxLineWidth - indentX);
      const neededHeight = wrappedText.length * 4.5 + 3;
      checkPageBreak(neededHeight);
      
      // Quote line
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.6);
      doc.line(marginX, y, marginX, y + neededHeight - 2);
      
      doc.text(wrappedText, marginX + indentX, y + 3);
      y += neededHeight;
    }
    // Standard text line
    else {
      const text = cleanMarkdownText(line);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42); // slate-900
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 4.5 + 2;
      checkPageBreak(neededHeight);
      
      doc.text(wrappedText, marginX, y + 3);
      y += neededHeight;
    }
  }

  // Generate PDF as Blob
  const pdfBlob = doc.output('blob');

  // Upload to Google Drive using createGooglePdf helper
  return createGooglePdf(title, pdfBlob, token);
}

export async function createGooglePdf(title: string, pdfBlob: Blob, token: string) {
  const boundary = 'pdf_boundary_multipart';
  
  const metadata = {
    name: title.endsWith('.pdf') ? title : `${title}.pdf`,
    mimeType: 'application/pdf',
  };

  const metadataPart = new Blob([
    `\r\n--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/pdf\r\n\r\n`
  ], { type: 'text/plain' });

  const endPart = new Blob([`\r\n--${boundary}--`], { type: 'text/plain' });

  const bodyBlob = new Blob([metadataPart, pdfBlob, endPart], { type: 'application/pdf' });

  const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: bodyBlob,
  });

  return handleResponse(res);
}

/**
 * 5. GMAIL INTEGRATION
 */
export async function sendGmailEmail(
  to: string,
  subject: string,
  bodyHtml: string,
  token: string
) {
  const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
  const emailLines = [
    `To: ${to}`,
    `Subject: ${utf8Subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    bodyHtml
  ];
  const email = emailLines.join('\r\n');
  const base64SafeEmail = btoa(unescape(encodeURIComponent(email)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: base64SafeEmail,
    }),
  });

  return handleResponse(res);
}

export async function createGmailDraft(
  subject: string,
  bodyHtml: string,
  token: string
) {
  const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;
  const emailLines = [
    `Subject: ${utf8Subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: 7bit',
    '',
    bodyHtml
  ];
  const email = emailLines.join('\r\n');
  const base64SafeEmail = btoa(unescape(encodeURIComponent(email)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        raw: base64SafeEmail,
      },
    }),
  });

  return handleResponse(res);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function convertMarkdownToHtml(markdown: string): string {
  if (!markdown) return '';
  const lines = markdown.split('\n');
  let inList = false;
  let inQuote = false;
  const htmlLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (line === '') {
      if (inList) {
        htmlLines.push('</ul>');
        inList = false;
      }
      if (inQuote) {
        htmlLines.push('</blockquote>');
        inQuote = false;
      }
      htmlLines.push('<br/>');
      continue;
    }

    // Headers
    if (line.startsWith('# ')) {
      htmlLines.push(`<h1 style="color: #1e3a8a; font-family: sans-serif; font-size: 24px; margin-top: 20px; margin-bottom: 10px;">${escapeHtml(line.substring(2))}</h1>`);
    } else if (line.startsWith('## ')) {
      htmlLines.push(`<h2 style="color: #1e3a8a; font-family: sans-serif; font-size: 20px; margin-top: 16px; margin-bottom: 8px;">${escapeHtml(line.substring(3))}</h2>`);
    } else if (line.startsWith('### ')) {
      htmlLines.push(`<h3 style="color: #475569; font-family: sans-serif; font-size: 16px; margin-top: 12px; margin-bottom: 6px;">${escapeHtml(line.substring(4))}</h3>`);
    }
    // Bullet lists
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        htmlLines.push('<ul style="font-family: sans-serif; font-size: 14px; color: #334155; padding-left: 20px;">');
        inList = true;
      }
      htmlLines.push(`<li style="margin-bottom: 4px;">${escapeHtml(line.substring(2))}</li>`);
    }
    // Quotes
    else if (line.startsWith('> ')) {
      if (!inQuote) {
        htmlLines.push('<blockquote style="border-left: 4px solid #cbd5e1; padding-left: 12px; color: #64748b; font-style: italic; margin: 12px 0;">');
        inQuote = true;
      }
      htmlLines.push(escapeHtml(line.substring(2)));
    }
    // Standard Paragraph
    else {
      if (inList) {
        htmlLines.push('</ul>');
        inList = false;
      }
      if (inQuote) {
        htmlLines.push('</blockquote>');
        inQuote = false;
      }
      
      // Inline styles for bold/italic if any
      let text = escapeHtml(line);
      text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
      
      htmlLines.push(`<p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #0f172a; margin-bottom: 12px;">${text}</p>`);
    }
  }

  if (inList) htmlLines.push('</ul>');
  if (inQuote) htmlLines.push('</blockquote>');

  return `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff;">
      <div style="background-color: #2563eb; padding: 12px; border-radius: 6px; margin-bottom: 20px;">
        <h2 style="color: #ffffff; margin: 0; font-size: 18px; text-align: center; font-family: sans-serif;">Kumparan AI Assistant - Draf Laporan Jurnalistik</h2>
      </div>
      ${htmlLines.join('\n')}
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin-top: 30px; margin-bottom: 15px;" />
      <p style="font-size: 11px; color: #94a3b8; text-align: center; font-family: sans-serif;">Dikirim otomatis via Kumparan AI Assistant & Google Workspace integration.</p>
    </div>
  `;
}

/**
 * 6. LOCAL DOWNLOAD SYSTEM (PDF and Word)
 */
export function downloadArticleAsPdf(
  title: string,
  topic: string,
  format: string,
  tone: string,
  articleContent: string
) {
  const doc = new jsPDF({
    orientation: 'p',
    unit: 'mm',
    format: 'a4'
  });

  const marginX = 20;
  const maxLineWidth = 170; // 210 - 20 - 20
  let y = 15;
  const pageHeight = 297;

  function checkPageBreak(neededHeight: number) {
    if (y + neededHeight > pageHeight - 20) {
      doc.addPage();
      y = 20;
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(150, 150, 150);
      doc.text('Jurnal AI-fath - Dokumen Formal & Laporan Jurnalistik', marginX, 10);
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.2);
      doc.line(marginX, 12, 190, 12);
    }
  }

  function cleanMarkdownText(text: string): string {
    return text
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/_(.*?)_/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .trim();
  }

  // Draw Header Banner
  doc.setFillColor(37, 99, 235); // Jurnal AI-fath Blue
  doc.rect(marginX, y, maxLineWidth, 3, 'F');
  y += 8;

  // Logo Text
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(37, 99, 235);
  doc.text('JURNAL AI-FATH EDITORIAL SUITE', marginX, y);
  
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('DOKUMEN EDITORIAL FORMAL / SURAT RESMI', 110, y);
  y += 4;

  // Divider Line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, 190, y);
  y += 6;

  // Metadata Card
  doc.setFillColor(248, 250, 252);
  doc.rect(marginX, y, maxLineWidth, 24, 'F');
  doc.setDrawColor(241, 245, 249);
  doc.rect(marginX, y, maxLineWidth, 24, 'D');

  const dateStr = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('TOPIK / BRIEF:', marginX + 4, y + 5);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  const topicWrapped = doc.splitTextToSize(topic, 120);
  doc.text(topicWrapped.slice(0, 2), marginX + 32, y + 5);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('FORMAT TULISAN:', marginX + 4, y + 14);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(format, marginX + 32, y + 14);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('NADA / TONE:', marginX + 85, y + 14);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(tone, marginX + 108, y + 14);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(71, 85, 105);
  doc.text('TANGGAL EXPORT:', marginX + 4, y + 20);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  doc.text(dateStr, marginX + 32, y + 20);

  y += 32;

  const lines = articleContent.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();
    if (line === '') {
      y += 4;
      continue;
    }

    if (line.startsWith('# ')) {
      const text = cleanMarkdownText(line.substring(2));
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(15, 23, 42);
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 7 + 4;
      checkPageBreak(neededHeight);
      doc.text(wrappedText, marginX, y + 5);
      y += neededHeight;
    }
    else if (line.startsWith('## ')) {
      const text = cleanMarkdownText(line.substring(3));
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(15, 23, 42);
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 6 + 3;
      checkPageBreak(neededHeight);
      doc.text(wrappedText, marginX, y + 4);
      y += neededHeight;
    }
    else if (line.startsWith('### ')) {
      const text = cleanMarkdownText(line.substring(4));
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85);
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 5 + 3;
      checkPageBreak(neededHeight);
      doc.text(wrappedText, marginX, y + 4);
      y += neededHeight;
    }
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      const text = cleanMarkdownText(line.substring(2));
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      const indentX = 5;
      const bullet = '• ';
      const wrappedText = doc.splitTextToSize(text, maxLineWidth - indentX);
      const neededHeight = wrappedText.length * 4.5 + 2;
      checkPageBreak(neededHeight);
      doc.text(bullet, marginX, y + 3);
      doc.text(wrappedText, marginX + indentX, y + 3);
      y += neededHeight;
    }
    else if (/^\d+[\.\)]\s+/.test(line)) {
      const match = line.match(/^(\d+[\.\)]\s+)(.*)/);
      const prefix = match ? match[1] : '';
      const text = cleanMarkdownText(match ? match[2] : line);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(51, 65, 85);
      const indentX = 7;
      const wrappedText = doc.splitTextToSize(text, maxLineWidth - indentX);
      const neededHeight = wrappedText.length * 4.5 + 2;
      checkPageBreak(neededHeight);
      doc.text(prefix, marginX, y + 3);
      doc.text(wrappedText, marginX + indentX, y + 3);
      y += neededHeight;
    }
    else if (line.startsWith('> ')) {
      const text = cleanMarkdownText(line.substring(2));
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      const indentX = 5;
      const wrappedText = doc.splitTextToSize(text, maxLineWidth - indentX);
      const neededHeight = wrappedText.length * 4.5 + 3;
      checkPageBreak(neededHeight);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.6);
      doc.line(marginX, y, marginX, y + neededHeight - 2);
      doc.text(wrappedText, marginX + indentX, y + 3);
      y += neededHeight;
    }
    else {
      const text = cleanMarkdownText(line);
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      const wrappedText = doc.splitTextToSize(text, maxLineWidth);
      const neededHeight = wrappedText.length * 4.5 + 2;
      checkPageBreak(neededHeight);
      doc.text(wrappedText, marginX, y + 3);
      y += neededHeight;
    }
  }

  doc.save(`${title.replace(/[^a-zA-Z0-9_\-]+/g, '_')}.pdf`);
}

export function downloadArticleAsWord(
  title: string,
  topic: string,
  format: string,
  tone: string,
  articleContent: string
) {
  const htmlContent = convertMarkdownToHtmlForWord(title, topic, format, tone, articleContent);
  const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${title.replace(/[^a-zA-Z0-9_\-]+/g, '_')}.doc`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function convertMarkdownToHtmlForWord(
  title: string,
  topic: string,
  format: string,
  tone: string,
  markdown: string
): string {
  if (!markdown) return '';
  const lines = markdown.split('\n');
  let inList = false;
  let inQuote = false;
  const htmlLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (line === '') {
      if (inList) {
        htmlLines.push('</ul>');
        inList = false;
      }
      if (inQuote) {
        htmlLines.push('</blockquote>');
        inQuote = false;
      }
      htmlLines.push('<p style="margin-bottom: 12pt;"></p>');
      continue;
    }

    // Headers
    if (line.startsWith('# ')) {
      htmlLines.push(`<h1 style="color: #2563eb; font-family: 'Arial', sans-serif; font-size: 20pt; font-weight: bold; margin-top: 18pt; margin-bottom: 6pt;">${escapeHtml(line.substring(2))}</h1>`);
    } else if (line.startsWith('## ')) {
      htmlLines.push(`<h2 style="color: #1e3a8a; font-family: 'Arial', sans-serif; font-size: 15pt; font-weight: bold; margin-top: 14pt; margin-bottom: 4pt;">${escapeHtml(line.substring(3))}</h2>`);
    } else if (line.startsWith('### ')) {
      htmlLines.push(`<h3 style="color: #475569; font-family: 'Arial', sans-serif; font-size: 12pt; font-weight: bold; margin-top: 10pt; margin-bottom: 3pt;">${escapeHtml(line.substring(4))}</h3>`);
    }
    // Bullet lists
    else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!inList) {
        htmlLines.push('<ul style="font-family: \'Times New Roman\', serif; font-size: 11pt; color: #111111; padding-left: 24pt;">');
        inList = true;
      }
      htmlLines.push(`<li style="margin-bottom: 4pt; line-height: 1.5;">${escapeHtml(line.substring(2))}</li>`);
    }
    // Quotes / Blockquotes
    else if (line.startsWith('> ')) {
      if (!inQuote) {
        htmlLines.push('<blockquote style="border-left: 3pt solid #cbd5e1; padding-left: 12pt; color: #475569; font-style: italic; margin-top: 10pt; margin-bottom: 10pt; background-color: #f8fafc; padding-top: 6pt; padding-bottom: 6pt;">');
        inQuote = true;
      }
      htmlLines.push(`<p style="margin: 0; line-height: 1.5;">${escapeHtml(line.substring(2))}</p>`);
    }
    // Standard Paragraph
    else {
      if (inList) {
        htmlLines.push('</ul>');
        inList = false;
      }
      if (inQuote) {
        htmlLines.push('</blockquote>');
        inQuote = false;
      }
      
      let text = escapeHtml(line);
      text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
      
      // Standard professional legal or document layout: Times New Roman, 11pt, 1.5 line height, justified
      htmlLines.push(`<p style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; line-height: 1.5; color: #111111; text-align: justify; text-indent: 0.5in; margin-bottom: 10pt;">${text}</p>`);
    }
  }

  if (inList) htmlLines.push('</ul>');
  if (inQuote) htmlLines.push('</blockquote>');

  const dateStr = new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head>
      <meta charset="utf-8">
      <title>${title}</title>
      <!--[if gte mso 9]>
      <xml>
        <w:WordDocument>
          <w:View>Print</w:View>
          <w:Zoom>100</w:Zoom>
          <w:DoNotOptimizeForBrowser/>
        </w:WordDocument>
      </xml>
      <![endif]-->
      <style>
        @page {
          size: 8.5in 11.0in; /* Letter */
          margin: 1.0in 1.0in 1.0in 1.0in;
        }
        body {
          font-family: 'Times New Roman', Times, serif;
          font-size: 11pt;
          line-height: 1.5;
          color: #000000;
        }
      </style>
    </head>
    <body>
      <div style="border-bottom: 2pt solid #2563eb; padding-bottom: 6pt; margin-bottom: 18pt;">
        <p style="font-family: 'Arial', sans-serif; font-size: 9pt; font-weight: bold; color: #2563eb; margin: 0;">JURNAL AI-FATH EDITORIAL CMS & INVESTIGATIVE SUITE</p>
        <p style="font-family: 'Arial', sans-serif; font-size: 8pt; color: #64748b; margin: 0;">DOKUMEN RESMI / FORMAL EDITORIAL & SURAT KUASA</p>
      </div>

      <table border="1" cellspacing="0" cellpadding="6" style="width: 100%; border-collapse: collapse; border: 1px solid #cbd5e1; font-family: 'Arial', sans-serif; font-size: 9pt; margin-bottom: 24pt;">
        <tr style="background-color: #f8fafc;">
          <td style="width: 25%; font-weight: bold; color: #475569;">TOPIK / BRIEF</td>
          <td style="width: 75%; color: #0f172a;">${escapeHtml(topic)}</td>
        </tr>
        <tr>
          <td style="font-weight: bold; color: #475569;">FORMAT DOKUMEN</td>
          <td style="color: #0f172a;">${escapeHtml(format)}</td>
        </tr>
        <tr style="background-color: #f8fafc;">
          <td style="font-weight: bold; color: #475569;">NADA PENULISAN</td>
          <td style="color: #0f172a;">${escapeHtml(tone)}</td>
        </tr>
        <tr>
          <td style="font-weight: bold; color: #475569;">TANGGAL EXPORT</td>
          <td style="color: #0f172a;">${dateStr}</td>
        </tr>
      </table>

      <div style="font-family: 'Times New Roman', serif; font-size: 11pt; line-height: 1.5;">
        ${htmlLines.join('\n')}
      </div>

      <br/><br/><br/>
      <table style="width: 100%; font-family: 'Times New Roman', serif; font-size: 11pt; border: none;">
        <tr>
          <td style="width: 50%; text-align: center; border: none;">
            <p style="margin: 0;">Mengetahui,</p>
            <p style="margin: 0; font-weight: bold; text-decoration: underline; margin-top: 50pt;">( Redaktur Pelaksana Jurnal AI-fath )</p>
          </td>
          <td style="width: 50%; text-align: center; border: none;">
            <p style="margin: 0;">Jakarta, ${dateStr}</p>
            <p style="margin: 0; font-weight: bold; text-decoration: underline; margin-top: 50pt;">( Wartawan / Penulis Dokumen )</p>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}

/**
 * 7. GOOGLE SHEETS INTEGRATION
 */
export interface SheetTab {
  title: string;
  values: any[][];
}

export async function createGoogleSpreadsheet(
  title: string,
  tabs: string[],
  token: string
) {
  const body: any = {
    properties: {
      title: title
    }
  };

  if (tabs && tabs.length > 0) {
    body.sheets = tabs.map(tab => ({
      properties: {
        title: tab
      }
    }));
  }

  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  return handleResponse(res);
}

export async function populateSpreadsheetValues(
  spreadsheetId: string,
  data: { range: string; values: any[][] }[],
  token: string
) {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: data
      }),
    }
  );

  return handleResponse(res);
}


