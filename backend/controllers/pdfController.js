const pdfjsLib = require('pdfjs-dist/legacy/build/pdf.js');
const path = require('path');

// Configure pdfjs worker to use local file in Node.js
pdfjsLib.GlobalWorkerOptions.workerSrc = path.join(
  require.resolve('pdfjs-dist/legacy/build/pdf.js'),
  '../pdf.worker.js'
);

// ============ Roman Numeral Utilities ============

function romanToNumber(roman) {
  if (!roman || typeof roman !== 'string') return null;
  const romanMap = {
    i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000
  };
  const upperRoman = roman.toUpperCase();
  let result = 0;
  let prevValue = 0;
  
  for (let i = upperRoman.length - 1; i >= 0; i--) {
    const value = romanMap[upperRoman[i].toLowerCase()];
    if (!value) return null;
    if (value < prevValue) {
      result -= value;
    } else {
      result += value;
    }
    prevValue = value;
  }
  return result > 0 ? result : null;
}

function isValidRoman(str) {
  if (!str || typeof str !== 'string') return false;
  return /^[ivxlcdm]+$/i.test(str) && romanToNumber(str) !== null;
}

// ============ Page Number Detection ============

function extractPageNumber(token, numPages) {
  if (!token || typeof token !== 'string') return null;
  
  const trimmed = token.trim();
  
  // Reject tokens containing keywords that indicate non-page-number content
  const excludeKeywords = /\b(marks|question|semester|section|course|code|q\d+|exam|test|total|score|number|roll|reg|time|date|duration|answer)\b/i;
  if (excludeKeywords.test(trimmed)) {
    return null;
  }

  const maxPageNum = Math.max(numPages, 100);  // Allow up to doc size or 100, whichever is larger
  
  // Check for roman numerals (i, ii, iii, iv, v, vi, vii, viii, ix, x, etc.)
  const romanMatch = trimmed.match(/^[ivxlcdm]+$/i);
  if (romanMatch) {
    const num = romanToNumber(romanMatch[0].toLowerCase());
    if (num && num > 0 && num <= maxPageNum) {
      return { display: romanMatch[0], numeric: num };
    }
  }

  // Check for pagination prefixes: page, p, pg, pag (case-insensitive, with optional space/period)
  // Supports formats: "page 1", "page 1 of 6", "p.1", "pg 2 of 10", etc.
  // This is the MOST RELIABLE indicator of a page number
  const paginationMatch = trimmed.match(/^(?:page|p(?:ag)?|pg)[.\s]?(\d+)(?:\s+of\s+\d+)?$/i);
  if (paginationMatch) {
    const num = parseInt(paginationMatch[1], 10);
    if (!isNaN(num) && num > 0 && num <= maxPageNum) {
      return { display: paginationMatch[0].trim(), numeric: num };
    }
  }

  // Check for pure numeric tokens - ACCEPT but will validate sequentially
  if (/^\d+$/.test(trimmed)) {
    const num = parseInt(trimmed, 10);
    if (!isNaN(num) && num > 0 && num <= maxPageNum) {
      return { display: trimmed, numeric: num };
    }
  }

  return null;
}

function classifyPosition(x, y, width, height) {
  // More generous margin zones to catch page numbers in various locations
  const topMargin = height * 0.20;      // 20% from top
  const bottomMargin = height * 0.20;   // 20% from bottom
  const leftMargin = width * 0.35;      // 35% from left
  const rightMargin = width * 0.65;     // 35% from right

  const isTop = y >= (height - topMargin);
  const isBottom = y <= bottomMargin;
  const isLeft = x <= leftMargin;
  const isRight = x >= rightMargin;

  let vert = 'middle';
  let horiz = 'center';

  if (isTop) vert = 'top';
  else if (isBottom) vert = 'bottom';

  if (isLeft) horiz = 'left';
  else if (isRight) horiz = 'right';

  return `${vert}-${horiz}`;
}

function findPrintedNumberOnFirstPage(items, width, height, numPages) {
  // Collect all text items with their positions
  const allItems = [];
  
  for (const item of items) {
    const str = (item.str || '').trim();
    if (!str) continue;

    const transform = item.transform || item.transformMatrix || [];
    const x = transform[4] || 0;
    const y = transform[5] || 0;
    
    allItems.push({ str, x, y });
  }

  // Define header and footer zones (more generous)
  const headerZone = height * 0.15;      // Top 15%
  const footerZone = height * 0.15;      // Bottom 15%
  
  const headerItems = [];
  const footerItems = [];
  
  // Separate items into header, footer
  for (const item of allItems) {
    // Header: top area
    if (item.y >= (height - headerZone)) {
      headerItems.push(item);
    }
    // Footer: bottom area
    else if (item.y <= footerZone) {
      footerItems.push(item);
    }
  }

  // Helper: check if a pure number is part of "page X of Y" format
  function isPageOfPattern(items, targetItem) {
    const itemIndex = items.indexOf(targetItem);
    if (itemIndex === -1) return false;
    
    const str = targetItem.str.toLowerCase().trim();
    
    // Check if pure number
    if (!/^\d+$/.test(str)) return false;
    
    // Pattern 1: "page" before it
    if (itemIndex > 0) {
      const prevStr = items[itemIndex - 1].str.toLowerCase().trim();
      if (/^(page|p|pg|pag)([.\s])?$/.test(prevStr)) {
        return true;
      }
    }
    
    // Pattern 2: "of X" after it
    if (itemIndex + 2 < items.length) {
      const nextStr = items[itemIndex + 1].str.toLowerCase().trim();
      const nextNextStr = items[itemIndex + 2].str.trim();
      if (nextStr === 'of' && /^\d+$/.test(nextNextStr)) {
        return true;
      }
    }
    
    return false;
  }

  // Helper: check if a number is followed by ordinal suffix or preceded by contextual keyword
  function isNotPageNumber(items, targetItem) {
    const itemIndex = items.indexOf(targetItem);
    if (itemIndex === -1) return false;
    
    // Check if next item is an ordinal suffix (st, nd, rd, th)
    if (itemIndex + 1 < items.length) {
      const nextStr = items[itemIndex + 1].str.toLowerCase().trim();
      if (/^(st|nd|rd|th)$/.test(nextStr)) {
        return true;
      }
    }
    
    // Check if previous item is a contextual keyword (but NOT "page" or pagination)
    if (itemIndex > 0) {
      const prevStr = items[itemIndex - 1].str.toLowerCase().trim();
      const contextKeywords = /^(marks?|score|total|question|q\d+|answer|max|out|roll|reg|time|date|duration)[:.]?$/;
      if (contextKeywords.test(prevStr)) {
        return true;
      }
    }
    
    return false;
  }

  // Priority 1: Search header
  console.log(`[First Page] Scanning header (${headerItems.length} items)`);
  for (const item of headerItems) {
    // Skip if this is ordinal or preceded by context keyword
    if (isNotPageNumber(headerItems, item)) {
      console.log(`[First Page] Skipping non-page-number "${item.str}" in header`);
      continue;
    }
    
    // Check if part of "page X of Y" pattern
    if (isPageOfPattern(headerItems, item)) {
      const num = parseInt(item.str, 10);
      if (num > 0 && num <= Math.max(numPages, 100)) {
        console.log(`[First Page] Found page number "${item.str}" in header (page X of Y format)`);
        return {
          result: { display: item.str, numeric: num },
          location: { x: item.x, y: item.y }
        };
      }
    }
    
    const result = extractPageNumber(item.str, numPages);
    if (result) {
      console.log(`[First Page] Found page number "${item.str}" in header`);
      return {
        result,
        location: { x: item.x, y: item.y }
      };
    }
  }

  // Priority 2: Search footer
  console.log(`[First Page] Scanning footer (${footerItems.length} items)`);
  for (const item of footerItems) {
    // Skip if this is ordinal or preceded by context keyword
    if (isNotPageNumber(footerItems, item)) {
      console.log(`[First Page] Skipping non-page-number "${item.str}" in footer`);
      continue;
    }
    
    // Check if part of "page X of Y" pattern
    if (isPageOfPattern(footerItems, item)) {
      const num = parseInt(item.str, 10);
      if (num > 0 && num <= Math.max(numPages, 100)) {
        console.log(`[First Page] Found page number "${item.str}" in footer (page X of Y format)`);
        return {
          result: { display: item.str, numeric: num },
          location: { x: item.x, y: item.y }
        };
      }
    }
    
    const result = extractPageNumber(item.str, numPages);
    if (result) {
      console.log(`[First Page] Found page number "${item.str}" in footer`);
      return {
        result,
        location: { x: item.x, y: item.y }
      };
    }
  }

  console.log('[First Page] No page number found in header or footer');
  return { result: null, location: null };
}

function findPageNumberAtLocation(items, location, width, height, numPages) {
  if (!location) return null;

  // Define header and footer zones
  const headerZone = height * 0.15;
  const footerZone = height * 0.15;
  const tolerance = Math.max(width, height) * 0.08;  // 8% tolerance

  const headerItems = [];
  const footerItems = [];

  // Separate items into header, footer
  for (const item of items) {
    const str = (item.str || '').trim();
    if (!str) continue;

    const transform = item.transform || item.transformMatrix || [];
    const x = transform[4] || 0;
    const y = transform[5] || 0;

    // Header
    if (y >= (height - headerZone)) {
      headerItems.push({ str, x, y });
    }
    // Footer
    else if (y <= footerZone) {
      footerItems.push({ str, x, y });
    }
  }

  // Helper: check if a pure number is part of "page X of Y" format
  function isPageOfPattern(items, targetItem) {
    const itemIndex = items.indexOf(targetItem);
    if (itemIndex === -1) return false;
    
    const str = targetItem.str.toLowerCase().trim();
    
    // Check if pure number
    if (!/^\d+$/.test(str)) return false;
    
    // Pattern 1: "page" before it
    if (itemIndex > 0) {
      const prevStr = items[itemIndex - 1].str.toLowerCase().trim();
      if (/^(page|p|pg|pag)([.\s])?$/.test(prevStr)) {
        return true;
      }
    }
    
    // Pattern 2: "of X" after it
    if (itemIndex + 2 < items.length) {
      const nextStr = items[itemIndex + 1].str.toLowerCase().trim();
      const nextNextStr = items[itemIndex + 2].str.trim();
      if (nextStr === 'of' && /^\d+$/.test(nextNextStr)) {
        return true;
      }
    }
    
    return false;
  }

  // Helper: check if a number is followed by ordinal suffix or preceded by contextual keyword
  function isNotPageNumber(items, targetItem) {
    const itemIndex = items.indexOf(targetItem);
    if (itemIndex === -1) return false;
    
    // Check if next item is an ordinal suffix (st, nd, rd, th)
    if (itemIndex + 1 < items.length) {
      const nextStr = items[itemIndex + 1].str.toLowerCase().trim();
      if (/^(st|nd|rd|th)$/.test(nextStr)) {
        return true;
      }
    }
    
    // Check if previous item is a contextual keyword (but NOT "page" or pagination)
    if (itemIndex > 0) {
      const prevStr = items[itemIndex - 1].str.toLowerCase().trim();
      const contextKeywords = /^(marks?|score|total|question|q\d+|answer|max|out|roll|reg|time|date|duration)[:.]?$/;
      if (contextKeywords.test(prevStr)) {
        return true;
      }
    }
    
    return false;
  }

  // Search header first
  for (const item of headerItems) {
    const xDiff = Math.abs(item.x - location.x);
    const yDiff = Math.abs(item.y - location.y);
    
    if (xDiff <= tolerance && yDiff <= tolerance) {
      // Skip if this is ordinal or preceded by context keyword
      if (isNotPageNumber(headerItems, item)) {
        continue;
      }
      
      // Check if part of "page X of Y" pattern
      if (isPageOfPattern(headerItems, item)) {
        const num = parseInt(item.str, 10);
        if (num > 0 && num <= Math.max(numPages, 100)) {
          return { display: item.str, numeric: num };
        }
      }
      
      const result = extractPageNumber(item.str, numPages);
      if (result) {
        return result;
      }
    }
  }

  // Search footer
  for (const item of footerItems) {
    const xDiff = Math.abs(item.x - location.x);
    const yDiff = Math.abs(item.y - location.y);
    
    if (xDiff <= tolerance && yDiff <= tolerance) {
      // Skip if this is ordinal or preceded by context keyword
      if (isNotPageNumber(footerItems, item)) {
        continue;
      }
      
      // Check if part of "page X of Y" pattern
      if (isPageOfPattern(footerItems, item)) {
        const num = parseInt(item.str, 10);
        if (num > 0 && num <= Math.max(numPages, 100)) {
          return { display: item.str, numeric: num };
        }
      }
      
      const result = extractPageNumber(item.str, numPages);
      if (result) {
        return result;
      }
    }
  }

  return null;
}

// ============ Question Detection ============

function findQuestionsOnPage(fullText) {
  if (!fullText || typeof fullText !== 'string') return [];
  
  const questions = [];
  const seen = new Set();

  // Pattern 1: Q1, Q.1, Q 1, Q(1), Q[1], etc.
  let match;
  const qPattern = /\bQ\.?\s*[\(\[]?\s*(\d{1,4})\s*[\)\]]?(?=[:\s\.])/gi;
  while ((match = qPattern.exec(fullText))) {
    const num = parseInt(match[1], 10);
    if (!isNaN(num) && num > 0 && num < 1000 && !seen.has(num)) {
      questions.push(num);
      seen.add(num);
    }
  }

  // Pattern 2: Question 1, Question 23, etc.
  const questionPattern = /\bQuestion\s+(\d{1,4})\b/gi;
  while ((match = questionPattern.exec(fullText))) {
    const num = parseInt(match[1], 10);
    if (!isNaN(num) && num > 0 && num < 1000 && !seen.has(num)) {
      questions.push(num);
      seen.add(num);
    }
  }

  // Sort to maintain order
  questions.sort((a, b) => a - b);
  return questions;
}

// ============ Main Controller ============

exports.analyzePDF = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const results = [];

    for (const file of req.files) {
      try {
        const uint8Array = new Uint8Array(file.buffer);
        const loadingTask = pdfjsLib.getDocument({ data: uint8Array });
        const pdf = await loadingTask.promise;
        const numPages = pdf.numPages;

        const printedSequence = [];
        const pageQuestionsMap = {};
        let pageNumberLocation = null;
        let firstNumberedPageIndex = -1;

        // First pass: extract questions and find first numbered page
        for (let p = 1; p <= numPages; p++) {
          const page = await pdf.getPage(p);
          const viewport = page.getViewport({ scale: 1 });
          const width = viewport.width;
          const height = viewport.height;
          const textContent = await page.getTextContent();
          const items = textContent.items || [];

          // Extract questions
          const fullText = items.map(it => it.str || '').join(' ');
          const pageQuestions = findQuestionsOnPage(fullText);
          if (pageQuestions.length > 0) {
            pageQuestionsMap[p] = pageQuestions;
          }

          // Find first page with printed page number
          if (firstNumberedPageIndex === -1) {
            const { result, location } = findPrintedNumberOnFirstPage(items, width, height, numPages);
            if (result) {
              firstNumberedPageIndex = p;
              pageNumberLocation = location;
              console.log(`[Analysis] First numbered page found at index ${p}: ${result.display}`);
            }
          }
        }

        // Second pass: if we found a numbered page, detect all subsequent page numbers
        if (firstNumberedPageIndex !== -1) {
          for (let p = firstNumberedPageIndex; p <= numPages; p++) {
            const page = await pdf.getPage(p);
            const viewport = page.getViewport({ scale: 1 });
            const width = viewport.width;
            const height = viewport.height;
            const textContent = await page.getTextContent();
            const items = textContent.items || [];

            let result;
            if (p === firstNumberedPageIndex) {
              // First numbered page
              ({ result } = findPrintedNumberOnFirstPage(items, width, height, numPages));
            } else {
              // Subsequent pages - look at same location
              result = findPageNumberAtLocation(items, pageNumberLocation, width, height, numPages);
            }

            if (result) {
              printedSequence.push({
                pageIndex: p,
                display: result.display,
                numeric: result.numeric
              });
            } else {
              // Stop if page number not found (indicates end of numbered section)
              break;
            }
          }
        }

        // Build page summary - only show pages with printed page numbers
        const pageSummary = [];
        
        for (const entry of printedSequence) {
          const questions = pageQuestionsMap[entry.pageIndex] || [];
          let range = null;
          
          if (questions.length > 0) {
            const min = Math.min(...questions);
            const max = Math.max(...questions);
            range = min === max ? `${min}` : `${min}-${max}`;
          }

          pageSummary.push({
            printedPage: entry.display,
            range,
            questionStarts: questions
          });
        }

        results.push({
          fileName: file.originalname,
          totalPages: numPages,
          printedPageSequence: printedSequence.map(e => e.display),
          pageSummary
        });

      } catch (err) {
        console.error(`Error processing ${file.originalname}:`, err);
        results.push({
          fileName: file.originalname,
          error: err.message
        });
      }
    }

    res.json({ results });

  } catch (error) {
    console.error('Error in analyzePDF:', error);
    next(error);
  }
};
