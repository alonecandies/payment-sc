const fs = require("fs");
const path = require("path");
const solc = require("solc");

// File finder for solc
function findImportPath(importPath, currentDir) {
  // If it starts with @, it's from node_modules
  if (importPath.startsWith("@")) {
    return path.join(__dirname, "node_modules", importPath);
  }

  // If it starts with ./, ../, or /, resolve relative to current file
  if (importPath.startsWith(".") || importPath.startsWith("/")) {
    const resolvedPath = path.resolve(currentDir, importPath);
    if (fs.existsSync(resolvedPath)) {
      return resolvedPath;
    }
  }

  // Try as node_modules
  const nmPath = path.join(__dirname, "node_modules", importPath);
  if (fs.existsSync(nmPath)) {
    return nmPath;
  }

  return null;
}

// Compiler with file callback
function compile() {
  const sources = {};

  function readFile(filePath) {
    // Normalize the file path
    let normalizedPath = filePath;

    // If it's not an absolute path, make it absolute
    if (!path.isAbsolute(normalizedPath)) {
      // Check if it's relative to __dirname
      const potentialPath = path.join(__dirname, normalizedPath);
      if (fs.existsSync(potentialPath)) {
        normalizedPath = potentialPath;
      }
    }

    // Read the file
    if (!fs.existsSync(normalizedPath)) {
      console.error(`File not found: ${normalizedPath}`);
      return null;
    }

    const content = fs.readFileSync(normalizedPath, "utf8");
    const relPath = path.relative(__dirname, normalizedPath);

    if (!sources[relPath]) {
      sources[relPath] = { content };
    }

    return content;
  }

  function findImports(content, currentFile) {
    const importRegex = /import\s+["'](.+?)["']/g;
    let match;
    const imports = [];

    while ((match = importRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }

    return imports;
  }

  function processFile(filePath) {
    const resolvedPath = path.resolve(filePath);

    // Check if already processed
    const relPath = path.relative(__dirname, resolvedPath);
    if (sources[relPath]) {
      return;
    }

    if (!fs.existsSync(resolvedPath)) {
      console.error(`File not found: ${resolvedPath}`);
      return;
    }

    const content = fs.readFileSync(resolvedPath, "utf8");
    sources[relPath] = { content };

    // Find and process imports
    const imports = findImports(content, resolvedPath);
    for (const importPath of imports) {
      let importedFilePath = findImportPath(
        importPath,
        path.dirname(resolvedPath)
      );

      if (!importedFilePath) {
        // Try as relative import from current file
        importedFilePath = path.resolve(
          path.dirname(resolvedPath),
          importPath
        );
      }

      if (fs.existsSync(importedFilePath)) {
        processFile(importedFilePath);
      }
    }
  }

  // Process all contract files
  const contractPath = path.join(__dirname, "contracts");
  const contractFiles = fs.readdirSync(contractPath).filter((f) =>
    f.endsWith(".sol")
  );

  for (const file of contractFiles) {
    processFile(path.join(contractPath, file));
  }

  console.log("Processing files to compile...");
  console.log("Total sources:", Object.keys(sources).length);

  const input = {
    language: "Solidity",
    sources: sources,
    settings: {
      outputSelection: {
        "*": {
          "*": ["abi", "evm.bytecode", "metadata"],
        },
      },
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  };

  console.log("Compiling...");
  const output = JSON.parse(solc.compile(JSON.stringify(input)));

  if (output.errors && output.errors.length > 0) {
    console.error("Compilation errors:");
    output.errors.forEach((error) => {
      console.error(
        `${error.sourceLocation?.file}: ${error.message} (${error.severity})`
      );
    });
    const hasErrors = output.errors.some((e) => e.severity === "error");
    if (hasErrors) {
      process.exit(1);
    }
  }

  // Save artifacts
  const artifactsDir = path.join(__dirname, "artifacts");
  if (!fs.existsSync(artifactsDir)) {
    fs.mkdirSync(artifactsDir, { recursive: true });
  }

  for (const [sourceFile, contracts] of Object.entries(
    output.contracts || {}
  )) {
    for (const [contractName, contract] of Object.entries(
      contracts || {}
    )) {
      const artifact = {
        contractName,
        abi: contract.abi,
        bytecode: "0x" + contract.evm.bytecode.object,
      };

      const artifactPath = path.join(
        artifactsDir,
        `${contractName}.json`
      );
      fs.writeFileSync(artifactPath, JSON.stringify(artifact, null, 2));
      console.log(`✓ Compiled ${contractName}`);
    }
  }

  console.log("Compilation successful!");
}

compile();
