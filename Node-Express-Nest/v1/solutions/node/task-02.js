const fs = require("fs");
const { Transform } = require("stream");
const { pipeline } = require("stream/promises");

class CSVParser extends Transform {
  constructor(options = {}) {
    super({ objectMode: true });
    this.headers = null;
    this.lineNumber = 0;
    this.buffer = "";
  }

  _transform(chunk, encoding, callback) {
    this.buffer = this.buffer + chunk.toString();
    const lines = this.buffer.split("\n");
    this.buffer = lines.pop();

    for (const line of lines) {
      if (line.trim() === "") continue;
      const values = line.replace("\r", "").split(",");
      for (let i = 0; i < values.length; i += 1) {
        values[i] = values[i].trim();
      }

      if (!this.headers) {
        this.headers = values;
        continue;
      }

      const record = {};
      this.headers.forEach((header, index) => {
        record[header] = values[index] || "";
      });
      this.push(record);
      this.lineNumber += 1;
    }

    callback();
  }

  _flush(callback) {
    if (this.buffer.trim()) {
      const values = this.buffer.split(",");
      for (let i = 0; i < values.length; i += 1) {
        values[i] = values[i].trim();
      }
      if (!this.headers) {
        this.headers = values;
      } else {
        const record = {};
        this.headers.forEach((header, index) => {
          record[header] = values[index] || "";
        });
        this.push(record);
      }
    }
    callback();
  }
}

/**
 * Data Transformer Stream
 * Applies transformations to each record
 */
class DataTransformer extends Transform {
  constructor(options = {}) {
    super({ objectMode: true });
  }

  _transform(record, encoding, callback) {
    record.name = capitalizeName(record.name);
    record.email = normalizeEmail(record.email);
    record.phone = formatPhone(record.phone);
    record.birthdate = standardizeDate(record.birthdate);
    record.city = capitalizeName(record.city);
    this.push(record);
    callback();
  }
}

/**
 * CSV Writer Transform Stream
 * Converts objects back to CSV format
 */
class CSVWriter extends Transform {
  constructor(options = {}) {
    super({ objectMode: true });
    this.headerWritten = false;
  }

  _transform(record, encoding, callback) {
    const keys = Object.keys(record);
    if (!this.headerWritten) {
      this.push(keys.join(",") + "\n");
      this.headerWritten = true;
    }

    const values = [];
    for (const key of keys) {
      values.push(record[key]);
    }
    this.push(values.join(",") + "\n");
    callback();
  }
}

/**
 * Helper Functions
 */

/**
 * Capitalize names properly
 * @param {string} name - Name to capitalize
 * @returns {string} Capitalized name
 */
function capitalizeName(name) {
  // TODO: Implement name capitalization
  // 1. Handle empty/null names
  // 2. Split by spaces and hyphens
  // 3. Capitalize each part
  // 4. Join back together
  // Examples:
  // "john doe" → "John Doe"
  // "mary-jane smith" → "Mary-Jane Smith"
  if (!name) return name;
  
  let tmp = name.split(' ').map(part => {
    return part.split('-').map(subPart => {
      return subPart.charAt(0).toUpperCase() + subPart.slice(1).toLowerCase();
    }).join('-');
  });

  return tmp.join(' ');
}

/**
 * Normalize email addresses
 * @param {string} email - Email to normalize
 * @returns {string} Normalized email or original if invalid
 */
function normalizeEmail(email) {
  // TODO: Implement email normalization
  // 1. Convert to lowercase
  // 2. Validate basic email format (contains @ and .)
  // 3. Return normalized email or original if invalid
  if (!email.includes('@') || !email.includes('.')) return email;

  email = email.toLowerCase();

  return email;
}

/**
 * Format phone numbers
 * @param {string} phone - Phone number to format
 * @returns {string} Formatted phone or "INVALID"
 */
function formatPhone(phone) {
  // TODO: Implement phone formatting
  // 1. Extract only digits
  // 2. Check if exactly 10 digits
  // 3. Format as (XXX) XXX-XXXX
  // 4. Return "INVALID" if not valid
  const digits = phone.replace(/\D/g, '');
  if (digits.length !== 10) return "INVALID";

  const formatted = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  return formatted;
}

/**
 * Standardize date formats
 * @param {string} date - Date to standardize
 * @returns {string} Date in YYYY-MM-DD format
 */
function standardizeDate(date) {
  // TODO: Implement date standardization
  // 1. Handle different input formats:
  //    - MM/DD/YYYY
  //    - YYYY-MM-DD
  //    - YYYY/MM/DD
  // 2. Convert to YYYY-MM-DD format
  // 3. Validate date is real
  // 4. Return original if invalid
  const parsedDate = new Date(date);
  if (isNaN(parsedDate.getTime())) {
    return date; // Invalid date, return original
  }

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
  const day = String(parsedDate.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * Main function to process CSV file
 * @param {string} inputPath - Path to input CSV file
 * @param {string} outputPath - Path to output CSV file
 * @returns {Promise} Promise that resolves when processing is complete
 */
async function processCSVFile(inputPath, outputPath) {
  // TODO: Implement the main processing pipeline
  // 1. Create read stream from input file
  // 2. Create transform streams (CSVParser, DataTransformer, CSVWriter)
  // 3. Create write stream to output file
  // 4. Use pipeline() to connect all streams
  // 5. Handle errors appropriately
  // 6. Return promise that resolves when complete

  try {
    const input = fs.createReadStream(inputPath);
    const output = fs.createWriteStream(outputPath);
    await pipeline(input, new CSVParser(), new DataTransformer(), new CSVWriter(), output);
  } catch (error) {
    throw new Error(`Failed to process CSV file: ${error.message}`);
  }
}

/**
 * Create sample input data for testing
 */
function createSampleData() {
  if (!fs.existsSync("data")) fs.mkdirSync("data", { recursive: true });
  const sample = "name,email,phone,birthdate,city\n" +
    "john doe,JOHN.DOE@EXAMPLE.COM,1234567890,12/25/1990,new york\n" +
    "jane smith,Jane.Smith@Gmail.Com,555-123-4567,1985-03-15,los angeles\n" +
    "bob johnson,BOB@TEST.COM,invalid-phone,03/22/1992,chicago\n" +
    "alice brown,alice.brown@company.org,9876543210,1988/07/04,houston";
  fs.writeFileSync("data/users.csv", sample);
}

// Export classes and functions
module.exports = {
  CSVParser,
  DataTransformer,
  CSVWriter,
  processCSVFile,
  capitalizeName,
  normalizeEmail,
  formatPhone,
  standardizeDate,
  createSampleData,
};

// Example usage (for testing):
const isReadyToTest = false;

if (isReadyToTest) {
  // Create sample data
  createSampleData();

  // Process the file
  processCSVFile("data/users.csv", "data/users_transformed.csv")
    .then(() => {
      console.log("✅ File transformation completed successfully!");

      // Read and display results
      const output = fs.readFileSync("data/users_transformed.csv", "utf-8");
      console.log("\n📄 Transformed CSV output:");
      console.log(output);
    })
    .catch((error) => {
      console.error("❌ Error processing file:", error.message);
    });
}
