const fs = require("fs");
const path = require("path");
const solc = require("solc");

// Read contract files
const contractPath = path.join(__dirname, "contracts");
const contractFiles = fs.readdirSync(contractPath).filter((f) =>
  f.endsWith(".sol")
);

// Read imports and prepare sources
function readFilesRecursive(filePath, sources = {}) {
  if (sources[filePath]) return sources;

  const content = fs.readFileSync(filePath, "utf8");
  const key = path.relative(__dirname, filePath);
  sources[key] = { content };

  // Simple regex to find imports
  const importRegex = /import\s+["'](.+?)["']/g;
  let match;

  while ((match = importRegex.exec(content)) !== null) {
    const importPath = match[1];

    // Handle node_modules imports
    if (!importPath.startsWith(".")) {
      const nodeModulesPath = path.join(
        __dirname,
        "node_modules",
        importPath
      );
      if (fs.existsSync(nodeModulesPath)) {
        readFilesRecursive(nodeModulesPath, sources);
      }
    } else {
      const resolvedPath = path.resolve(path.dirname(filePath), importPath);
      if (fs.existsSync(resolvedPath)) {
        readFilesRecursive(resolvedPath, sources);
      }
    }
  }

  return sources;
}

// Prepare all sources
let sources = {};
for (const file of contractFiles) {
  const filePath = path.join(contractPath, file);
  sources = readFilesRecursive(filePath, sources);
}

console.log("Sources to compile:", Object.keys(sources));

// Compile
const input = {
  language: "Solidity",
  sources: sources,
  settings: {
    outputSelection: {
      "*": {
        "*": ["abi", "evm.bytecode"],
      },
    },
    optimizer: {
      enabled: true,
      runs: 200,
    },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

// Save artifacts
const artifactsDir = path.join(__dirname, "artifacts");
if (!fs.existsSync(artifactsDir)) {
  fs.mkdirSync(artifactsDir, { recursive: true });
}

for (const [sourceFile, contracts] of Object.entries(
  output.contracts || {}
)) {
  for (const [contractName, contract] of Object.entries(contracts || {})) {
    const artifact = {
      contractName,
      abi: contract.abi,
      bytecode: contract.evm.bytecode.object,
    };

    const artifactPath = path.join(
      artifactsDir,
      `${contractName}.json`
    );
    fs.writeFileSync(artifactPath, JSON.stringify(artifact, null, 2));
    console.log(`Compiled ${contractName} -> ${artifactPath}`);
  }
}

if (output.errors) {
  console.error("Compilation errors:");
  output.errors.forEach((error) => console.error(error.message));
  process.exit(1);
}

console.log("Compilation successful!");
