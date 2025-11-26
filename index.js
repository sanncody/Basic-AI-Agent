require('dotenv').config();

const { GoogleGenAI } = require('@google/genai');
const prompt = require('prompt-sync')();

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const History = [];

function sum({ num1, num2 }) {
    return num1 + num2;
}

function prime({ num }) {
    if (num < 2) return false;

    for (let i = 2; i <= Math.sqrt(num); i++) {
        if (num % i === 0) {
            return false;
        }
    }

    return true;
}

async function getCryptoPrice({ coin }) {
    const response = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${coin}`);
    const data = await response.json();

    return data;
};


const sumDeclaration = {
    name: "sum",
    description: "Get the sum of 2 numbers provided in parameters",
    parameters: {
        type: 'OBJECT',
        properties: {
            num1: {
                type: 'NUMBER',
                description: 'This is the first number of addition'
            },
            num2: {
                type: 'NUMBER',
                description: 'This is the second number of addition'
            },
        },
        required: ['num1', 'num2']
    }
};

const cryptoDeclaration = {
    name: 'getCryptoPrice',
    description: "Get the current price of any crypto currency like bitcoin",
    parameters: {
        type: "OBJECT",
        properties: {
            coin: {
                type: 'STRING',
                description: "It will be the crypto currency name, like bitcoin"
            }
        },
        required: ['coin']
    }
};

const primeDeclaration = {
    name: 'prime',
    description: "Check whether a number is prime or not",
    parameters: {
        type: "OBJECT",
        properties: {
            num: {
                type: 'NUMBER',
                description: "It is the number to check whether it is prime or not"
            }
        },
        required: ['num']
    }
};

const availableTools = {
    sum,
    prime,
    getCryptoPrice
}

async function runAgent(userProblem) {

    History.push({
        role: "user",
        parts: [
            {
                text: userProblem
            }
        ]
    });

    // Loop until the model has no more function calls to make
    while (true) {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: History,
            config: {
                systemInstruction: `You are an AI Agent, You have access of 3 available tools like to
                                to find sum of 2 numbers, get crypto price of any currency and find a number whether it is prime or not

                                Use these tools whenever required to confirm user query.
                                If user ask general question you can answer it directly if you don't need help of these three tools`,
                tools: [
                    {
                        functionDeclarations: [sumDeclaration, primeDeclaration, cryptoDeclaration]
                    }
                ]
            }
        });

        if (response.functionCalls && response.functionCalls.length > 0) {
            console.log(response.functionCalls[0]);
            const { name, args } = response.functionCalls[0];

            const funCall = availableTools[name];
            const toolResponse = await funCall(args);

            const functionResponsePart = {
                name,
                response: {
                    result: toolResponse
                }
            }

            History.push({
                role: 'model',
                parts: [{ functionCall: response.functionCalls[0] }]
            });

            History.push({
                role: 'user',
                parts: [{ functionResponse: functionResponsePart }]
            });

        } else {
            History.push({
                role: 'model',
                parts: [{ text: response.text }]
            });

            console.log();
            
            console.log(response.text);
            break;
        }
    }
}

console.log();
async function main() {
    console.log();
    const userProblem = prompt("Ask me anything: ");
    await runAgent(userProblem);
    main();
}

main();